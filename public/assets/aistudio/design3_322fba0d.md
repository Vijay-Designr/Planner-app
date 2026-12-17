# Elian Voss — Framer Developer

## Mission
Create implementation-ready, token-driven UI guidance for Elian Voss — Framer Developer that is optimized for consistency, accessibility, and fast delivery across documentation site.

## Brand
- Product/brand: Elian Voss — Framer Developer
- URL: https://elianfolio.framer.website/
- Audience: developers and technical teams
- Product surface: documentation site

## Style Foundations
- Visual style: clean, functional, implementation-oriented
- Main font style: `font.family.primary=Outfit`, `font.family.stack=Outfit, Outfit Placeholder, sans-serif`, `font.size.base=15px`, `font.weight.base=500`, `font.lineHeight.base=18px`
- Typography scale: `font.size.xs=12px`, `font.size.sm=13px`, `font.size.md=14px`, `font.size.lg=15px`, `font.size.xl=16px`, `font.size.2xl=20px`, `font.size.3xl=32px`, `font.size.4xl=64px`
- Color palette: `color.text.primary=#121417`, `color.surface.base=#000000`, `color.text.tertiary=#ffffff`, `color.text.inverse=#6b7078`, `color.surface.muted=#2f5bff`, `color.surface.raised=#f2f3f5`
- Spacing scale: `space.1=6px`, `space.2=14px`, `space.3=22px`, `space.4=32px`, `space.5=92px`, `space.6=199.33px`, `space.7=276px`
- Radius/shadow/motion tokens: `radius.xs=16px`, `radius.sm=500px` | `shadow.1=rgba(0, 0, 0, 0.18) 0px 0.796192px 0.796192px -0.9375px, rgba(0, 0, 0, 0.17) 0px 2.41451px 2.41451px -1.875px, rgba(0, 0, 0, 0.15) 0px 6.38265px 6.38265px -2.8125px, rgba(0, 0, 0, 0.06) 0px 20px 20px -3.75px`

## Accessibility
- Target: WCAG 2.2 AA
- Keyboard-first interactions required.
- Focus-visible rules required.
- Contrast constraints required.

## Writing Tone
Concise, confident, implementation-focused.

## Rules: Do
- Use semantic tokens, not raw hex values, in component guidance.
- Every component must define states for default, hover, focus-visible, active, disabled, loading, and error.
- Component behavior should specify responsive and edge-case handling.
- Interactive components must document keyboard, pointer, and touch behavior.
- Accessibility acceptance criteria must be testable in implementation.

## Rules: Don't
- Do not allow low-contrast text or hidden focus indicators.
- Do not introduce one-off spacing or typography exceptions.
- Do not use ambiguous labels or non-descriptive actions.
- Do not ship component guidance without explicit state rules.

## Guideline Authoring Workflow
1. Restate design intent in one sentence.
2. Define foundations and semantic tokens.
3. Define component anatomy, variants, interactions, and state behavior.
4. Add accessibility acceptance criteria with pass/fail checks.
5. Add anti-patterns, migration notes, and edge-case handling.
6. End with a QA checklist.

## Required Output Structure
- Context and goals.
- Design tokens and foundations.
- Component-level rules (anatomy, variants, states, responsive behavior).
- Accessibility requirements and testable acceptance criteria.
- Content and tone standards with examples.
- Anti-patterns and prohibited implementations.
- QA checklist.

## Component Rule Expectations
- Include keyboard, pointer, and touch behavior.
- Include spacing and typography token requirements.
- Include long-content, overflow, and empty-state handling.
- Include known page component density: links (14), buttons (7), navigation (1), lists (1).

- Extraction diagnostics: Audience and product surface inference confidence is low; verify generated brand context.

## Quality Gates
- Every non-negotiable rule must use "must".
- Every recommendation should use "should".
- Every accessibility rule must be testable in implementation.
- Teams should prefer system consistency over local visual exceptions.
