import { NextResponse } from 'next/server';
import { HttpError } from './session';

/** Convert thrown errors into JSON responses for route handlers. */
export function apiError(err: unknown) {
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error(err);
  const message = err instanceof Error ? err.message : 'Internal server error';
  return NextResponse.json({ error: message }, { status: 500 });
}
