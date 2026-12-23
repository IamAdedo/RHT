-- Phase 3 (RBAC) — part 2 of 2. Runs AFTER 20260813 has committed 'admin'.
--
-- 1. `categories` table (managed product categories) + RLS + seed.
-- 2. Grants the new `admin` role staff access by rewriting the existing
--    products / orders / repair_tickets / solar_projects policies.
-- 3. Closes the privilege-escalation hole on profiles with a BEFORE UPDATE
--    trigger that blocks role / is_active changes unless the actor is a
--    super_admin or a service-role / direct-DB context.

-- =====================================================================
-- 1. CATEGORIES — replaces the hardcoded inventory <select> options.
-- =====================================================================
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    department TEXT NOT NULL CHECK (department IN ('computers', 'solar')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

-- Anyone may read active categories (storefront filter); staff who can manage
-- them also see inactive ones.
CREATE POLICY "Allow public read active categories" ON categories
    FOR SELECT USING (
        is_active = TRUE OR public.get_my_role() IN ('super_admin', 'admin')
    );

-- Only super_admin / admin may create, edit, or toggle categories.
CREATE POLICY "Allow category writes for admins" ON categories
    FOR ALL
    USING (public.get_my_role() IN ('super_admin', 'admin'))
    WITH CHECK (public.get_my_role() IN ('super_admin', 'admin'));

-- Seed from the existing department model (lib/siteConfig.ts DEPARTMENTS).
INSERT INTO categories (name, slug, department) VALUES
    ('Laptops',              'laptops',              'computers'),
    ('Desktops',             'desktops',             'computers'),
    ('Computer Accessories', 'computer-accessories', 'computers'),
    ('Accessories',          'accessories',          'computers'),
    ('Solar Inverters',      'solar-inverters',      'solar'),
    ('Batteries',            'batteries',            'solar'),
    ('Solar Panels',         'solar-panels',         'solar'),
    ('Solar Accessories',    'solar-accessories',    'solar')
ON CONFLICT (name) DO NOTHING;

-- =====================================================================
-- 2. Grant `admin` operational access (everything except user mgmt).
--    DROP + CREATE the Phase-1 policies, adding 'admin' to the role lists.
--    Customer self-read predicates are preserved unchanged.
-- =====================================================================

-- Products
DROP POLICY IF EXISTS "Allow public select active products" ON products;
CREATE POLICY "Allow public select active products" ON products
    FOR SELECT USING (
        is_active = TRUE
        OR public.get_my_role() IN ('super_admin', 'admin', 'sales_manager')
    );

DROP POLICY IF EXISTS "Allow write access for admin/sales manager" ON products;
CREATE POLICY "Allow write access for admin/sales manager" ON products
    FOR ALL USING (
        public.get_my_role() IN ('super_admin', 'admin', 'sales_manager')
    );

-- Orders
DROP POLICY IF EXISTS "Allow customers to view own orders" ON orders;
CREATE POLICY "Allow customers to view own orders" ON orders
    FOR SELECT USING (
        customer_id = auth.uid()
        OR public.get_my_role() IN ('super_admin', 'admin', 'sales_manager')
    );

DROP POLICY IF EXISTS "Allow update orders for admins/sales managers" ON orders;
CREATE POLICY "Allow update orders for admins/sales managers" ON orders
    FOR UPDATE USING (
        public.get_my_role() IN ('super_admin', 'admin', 'sales_manager')
    );

-- Repair tickets
DROP POLICY IF EXISTS "Allow select repair tickets" ON repair_tickets;
CREATE POLICY "Allow select repair tickets" ON repair_tickets
    FOR SELECT USING (
        customer_id = auth.uid()
        OR assigned_tech_id = auth.uid()
        OR public.get_my_role() IN ('super_admin', 'admin', 'repair_tech')
    );

DROP POLICY IF EXISTS "Allow update repair tickets for staff" ON repair_tickets;
CREATE POLICY "Allow update repair tickets for staff" ON repair_tickets
    FOR UPDATE USING (
        public.get_my_role() IN ('super_admin', 'admin', 'repair_tech')
    );

-- Solar projects
DROP POLICY IF EXISTS "Allow select solar projects" ON solar_projects;
CREATE POLICY "Allow select solar projects" ON solar_projects
    FOR SELECT USING (
        customer_id = auth.uid()
        OR public.get_my_role() IN ('super_admin', 'admin', 'solar_manager')
    );

DROP POLICY IF EXISTS "Allow update solar projects for staff" ON solar_projects;
CREATE POLICY "Allow update solar projects for staff" ON solar_projects
    FOR UPDATE USING (
        public.get_my_role() IN ('super_admin', 'admin', 'solar_manager')
    );

-- =====================================================================
-- 3. 🔒 Close the privilege-escalation hole.
--    The "Allow update self profile" policy lets a user update their own
--    row with no column restriction — including `role` and now `is_active`.
--    This BEFORE UPDATE trigger rejects changes to those privileged columns
--    unless the actor is a super_admin (via get_my_role) OR the request runs
--    with the service_role / a direct DB connection (no JWT) — which is how
--    the server-only /api/admin/users route and the bootstrap SQL operate.
--    Name/phone self-edits (Phase 2 settings page) keep working.
-- =====================================================================
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger AS $$
DECLARE
  claims   text := current_setting('request.jwt.claims', true);
  jwt_role text;
BEGIN
  IF claims IS NOT NULL AND claims <> '' THEN
    jwt_role := (claims::json ->> 'role');
  END IF;

  IF (NEW.role IS DISTINCT FROM OLD.role)
     OR (NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    IF public.get_my_role() = 'super_admin'
       OR jwt_role = 'service_role'
       OR jwt_role IS NULL THEN   -- direct DB / SQL editor (bootstrap)
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Only a super_admin may change a profile''s role or active status';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();
