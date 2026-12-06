/**
 * Compile-time checks (run by `npm run typecheck`, not by vitest): any body the
 * frontend can build from the contract must be accepted by the server's schema.
 */
import type { ProductInput } from '../src/contract.js'
import type { ProductInputSchemaIn } from '../src/routes/products.js'

export const productInputIsAccepted = (body: ProductInput): ProductInputSchemaIn => body
