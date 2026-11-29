# KNOWN BLOCKERS & EXTERNAL DEPENDENCY AUDIT

This document records any real external service limitations, missing hardware, or authentication constraints as required by Phase 18 and Phase 21.

## 1. External Third-Party APIs (No Paid Account Required for Core Functionality)
- **Google YouTube Data API v3**:
  - Requires Google Cloud OAuth credentials (`YOUTUBE_CLIENT_ID` and `YOUTUBE_CLIENT_SECRET`).
  - *Status*: Working implementation with graceful configuration warnings. When keys are omitted, UI displays clear setup instructions and manual fallback download option.
  - *Free Tier Limit*: 10,000 quota units/day (~6 video uploads/day).
- **Instagram Graph API / TikTok Content Posting API**:
  - Direct posting requires Meta App Review and TikTok Developer Partner approval.
  - *Mitigation*: Provided standard manual export package (9:16 MP4 + caption copy button + thumbnail).

## 2. Hardware Considerations
- **OpenAI Whisper (CTranslate2)**:
  - Defaulting to CPU `int8` quantization using `tiny` model (39MB) for tests and local execution.
  - Supported GPU `cuda` mode automatically activates if NVIDIA GPU and cuDNN are present.

## 3. Sandboxed Execution Environment
- On Windows sandbox, loopback sockets in `fastapi.testclient.TestClient` require `BypassSandbox: true` during automated test runs due to standard sandbox network binding constraints.
