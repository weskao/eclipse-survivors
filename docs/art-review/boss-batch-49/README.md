# ES4 Boss Rig — Batch 49 (WebP-only correction)

Nine original reference crops migrated from tracked PNG to WebP via the local towebp command. Original PNG SHA-256 remains in the updated manifest, along with WebP SHA-256, dimensions, alpha extrema and bounds. Source crops are reference-only and not runtime-approved. No production atlas has been changed.

Run `python3 docs/art-review/boss-batch-49/audit.py` from the repository. The old root-level `tests/test_audit.py` remains compatible with the audit's public interface. Original PNGs are retained in the earlier download ZIP and Git history.
