# Skill: Zod Schemas & Data Validation

## Objective
Implement type-safe request payload validation and data parsing using the Zod library.

## Metadata
- **Name**: Zod Validation Assistant
- **Description**: Schema definitions, parsing methods, error message formatting, and TypeScript type inference integration.
- **Category**: Schema Validation

## Core Guidelines
1. **Strict Validation**: Define schemas using Zod's `z.object` or specialized primitives to validate API payloads.
2. **Type Inference**: Infer TypeScript types directly from Zod schemas using `z.infer<typeof schema>` to maintain a single source of truth for types.
3. **Safe Parsing**: Prefer `safeParse` over `parse` to gracefully catch and handle validation errors without throwing exceptions.
4. **Custom Errors**: Define detailed and user-friendly error messages inside the schema validation fields.
