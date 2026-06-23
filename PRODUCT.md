# Vhois.ai Playground — Product Reference

Audio/meeting intelligence demo: capture → transcribe → edit → minutes → insights → export.

**Stack:** React/Vite (FE) · FastAPI (BE) · Cognito auth · S3 · DynamoDB · Bedrock · external transcription API · Recall (Meet bot)

---

## App Views (FE)

| View | Route | Purpose |
|------|-------|---------|
| Login | unauthenticated | Cognito sign-in |
| Library | `library` | Job list, filters, rename/delete |
| New capture | `new-audio` | Upload / record / Meet bot |
| Detail | `detail` | Per-job studio (5 tabs) |
| Live stream | `live-stream` | Real-time transcription (gated) |
| Profile | `profile` | Prefs + feature unlock |

**Layout:** `DashboardLayout` → `AppSidebar` (collapse/drawer) + main content. Mobile defaults to New capture.

---

## Detail Page Tabs

| Tab | Component | Gate |
|-----|-----------|------|
| Transcript | `TranscriptWorkspace` | After transcription |
| Minutes | `MinutesStudioTab` | Generate-first |
| Speakers | inline roster | After transcription |
| Insights | `InsightsStudioTab` | Generate-first |
| Export | `ExportStudioTab` | Partial data OK |

**Header:** `RecordingHeader` — title, status, audio, retry, delete.

---

## Frontend — Pages

### LoginPage
- Branded landing, metrics, Cognito login
- Scoped dark theme (`login-portal` tokens)

### MyAudiosPage (Library)
- Search, status/period/language/sort filters
- `CaptureListItem` rows — open, rename, delete, retry
- Pipeline strip: Capture → Transcript → Intelligence → Export

### NewAudioPage
- Modes: **Upload** | **Record** | **Meet bot** (if unlocked)
- Settings: language (22 langs), speaker mode (Auto/Exact/Range), audio source (record)
- Auto-mode disclaimer → prefer Exact/Range
- Background upload via `CaptureSessionContext`

### AudioDetailPage
- Polls job status (5s) until terminal
- Loads transcript, audio blob, MOM on tab open
- Session-extend modal on critical ops
- Toast host

### LiveStreamPage
- WebSocket/stream capture → live transcript feed
- Mic / system / both; AI copilot suggestions (`/api/live/suggest`)
- Keeps alive when navigating away
- Import to library on stop

### ProfilePage
- Name, theme (light/dark), font scale
- Feature unlock cards: Live stream, Google Meet

---

## Frontend — Transcript Studio

`TranscriptWorkspace` layout:

| Zone | Desktop | Mobile |
|------|---------|--------|
| Waveform | `WaveformDiarizationPanel` (WaveSurfer) | collapsible |
| Speakers | `SpeakerChips` + drag-assign | sheets |
| Timeline | `TranscriptTimeline` + search | same |
| Inspector | `TranscriptInspector` / `TranscriptRail` | bottom sheets |
| Save | `TranscriptSaveBar` auto-save 2.5s | same |

**Features:**
- Play/seek sync waveform ↔ segments
- Edit segment text, split, merge
- Speaker rename (syncs all tabs)
- Unassigned audio: drag-select on waveform → assign to speaker (creates segment)
- Translate transcript (API)
- Segment info panel, speaker names panel

---

## Frontend — Minutes Studio

`MinutesStudioTab`:
- Hero + quick template chips
- `PromptEditorCard` — tone, audience, length, toggles, custom prompt
- `GeneratedMinutesPanel` — summary, key points, decisions, actions, risks, formats
- Version history sidebar
- User edits: `EditableProseNote`, `EditableBulletList`, `EditableUserActionItems`
- `ContentSaveBar` — persist `user_edits`
- Export copy/download (txt/md)
- Extra formats: WhatsApp, email, press
- Mobile action sheets

**Templates:** formal_mom, executive_summary, action_items, decision_log, risks, whatsapp_summary, + more

---

## Frontend — Insights Studio

`InsightsStudioTab` (gated until `call_insights` or custom insights):

**Pre-generate:** Hero + `InsightPromptEditor` + empty card  
**Post-generate:** Full dashboard

| Section | Component |
|---------|-----------|
| KPIs | `InsightsKpiStrip` |
| A Timeline | `SentimentEnergyTimeline` |
| B Breakdown | `ConversationBreakdownChart` |
| Signals | `AgentQualitySignalsCard`, `CustomerBehaviorSignalsCard` |
| Coaching | `CoachingOpportunitiesCard` |
| Key insights | `KeyInsightsCard` |
| Critical moments | `CriticalMomentsTable` (seek) |
| Outcome | `OutcomePredictionGauges` |
| Manager summary | `ManagerSummaryCard` |
| Next actions | `NextBestActionsCard` |
| Evidence | `EvidenceSnippetsCard` |
| Custom | `CustomInsightSections` |

**Sidebar:** packs, filters, benchmarks, export (PDF/scorecard/CSV/share)  
**Packs:** sales_call_review, support_qa, collections_review, compliance_watch

---

## Frontend — Export Studio

`ExportStudioTab`:
- Data catalog (transcript, speakers, minutes, insights, raw JSON)
- Time range selector
- Format: PDF, DOCX, TXT, MD, JSON, CSV
- Options panel (metadata, timestamps, etc.)
- Live preview + download
- Mobile preview sheet

---

## Frontend — Context & Hooks

| Module | Role |
|--------|------|
| `AuthProvider` | Cognito, tokens, refresh |
| `CaptureSessionContext` | Upload/record pipeline, settings |
| `FeatureAccessContext` | Live stream / Meet bot flags |
| `LiveStreamActivityContext` | Stream state, background keep-alive |
| `PreferencesContext` | Theme, font, name |
| `useJobPipeline` | Upload → S3 → start job |
| `useAudioController` | Playback + seek |
| `useWaveformRegionSync` | WaveSurfer regions |
| `useMomUserEditsSave` | Debounced MOM/insights saves |
| `useSessionCritical` | Session extend on long ops |
| `useToast` | Notifications |

---

## Backend — API Routes

### Auth `/api/auth`
| Method | Path | Function |
|--------|------|----------|
| GET | `/config` | Cognito client config |
| POST | `/token` | Exchange code → tokens |
| POST | `/refresh` | Refresh access token |
| GET | `/me` | Current user |

### Jobs `/api/jobs`
| Method | Path | Function |
|--------|------|----------|
| POST | `/upload-url` | Presigned S3 URL |
| POST | `/import-live` | Import live stream transcript |
| POST | `/{id}/start` | Start transcription |
| GET | `/{id}/status` | Poll status |
| GET | `/{id}/audio-url` | Presigned audio |
| GET | `/{id}/audio` | Stream audio |
| GET | `/` | List user jobs |
| GET | `/{id}/raw` | Raw job JSON |
| PATCH | `/{id}` | Rename |
| DELETE | `/{id}` | Delete job + S3 |

### Transcript `/api/jobs`
| Method | Path | Function |
|--------|------|----------|
| GET | `/{id}/transcript` | Get segments + speaker map |
| PATCH | `/{id}/transcript` | Save edits |
| POST | `/{id}/transcript/translate` | Translate |

### Speakers `/api/jobs`
| Method | Path | Function |
|--------|------|----------|
| PATCH | `/{id}/speakers` | Update speaker names |

### MOM & Insights `/api/jobs`
| Method | Path | Function |
|--------|------|----------|
| POST | `/{id}/mom/generate` | Generate minutes |
| GET | `/{id}/mom` | Get MOM |
| PATCH | `/{id}/mom` | Save user_edits |
| GET | `/{id}/mom/versions` | List versions |
| GET | `/{id}/mom/versions/{vid}` | Get version |
| POST | `/{id}/mom/format` | WhatsApp/email/press |
| POST | `/{id}/mom/custom` | Custom MOM section |
| POST | `/{id}/insights/generate` | Call insights |
| POST | `/{id}/insights/custom` | Custom insight section |

### Features `/api/me/features`
| Method | Path | Function |
|--------|------|----------|
| GET | `/` | Feature access state |
| POST | `/unlock` | Unlock with code |
| PATCH | `/` | Toggle enabled |

### Live `/api/live`
| Method | Path | Function |
|--------|------|----------|
| POST | `/suggest` | Copilot suggestion |

### Bot `/api/bot`
| Method | Path | Function |
|--------|------|----------|
| POST | `/join` | Recall bot → meeting |
| POST | `/webhook` | Recall events |
| GET | `/avatar` | Bot avatar HTML |
| GET | `/logs`, `/testbot`, `/testtrans` | Debug |

### Health
| GET | `/api/health` | Service + config check |

---

## Backend — Services

| Service | Role |
|---------|------|
| `job_service` | Job CRUD, upload, transcription lifecycle |
| `transcript_service` | Load/save/translate transcript JSON (S3) |
| `s3_service` | Object storage, presign, JSON |
| `dynamodb_service` | Job metadata per user |
| `bedrock_service` | MOM + insights LLM generation |
| `bedrock_invoke` | Model invocation helpers |
| `bedrock_mantle` | OpenAI-compatible Bedrock path |
| `recall_service` | Google Meet / Zoom bot |
| `feature_access_service` | Per-user feature flags (S3) |

**Auth:** Cognito JWT via `get_current_user` on protected routes.

---

## Job Pipeline

```
UPLOAD_URL_CREATED → STARTING → PROCESSING_TRANSCRIPTION → TRANSCRIPT_READY → MOM_READY (optional)
                                                              ↓
                                                           FAILED
```

**Job record (DynamoDB):** jobId, userId, fileName, language, speaker config, status, S3 keys, timestamps.

**Artifacts (S3):** audio, transcript JSON, MOM JSON (minutes, call_insights, custom_insights, user_edits), raw API responses.

---

## Feature Flags

| Key | Unlocks |
|-----|---------|
| `live_stream` | Live stream nav + page |
| `google_meet` | Meet bot capture mode |

Stored per-user in S3; unlock via profile code; version invalidates stale unlocks.

---

## UI Component Tree (summary)

```
App
├── LoginPage
└── DashboardLayout
    ├── AppSidebar / MobileSidebarDrawer
    ├── ActiveCaptureBanner
    ├── CaptureActivityBridge
    └── AppRoutes
        ├── MyAudiosPage
        ├── NewAudioPage
        ├── AudioDetailPage
        │   ├── RecordingHeader
        │   ├── RecordingTabs
        │   ├── TranscriptWorkspace
        │   ├── MinutesStudioTab
        │   ├── Speakers (inline)
        │   ├── InsightsStudioTab
        │   └── ExportStudioTab
        ├── LiveStreamPage
        └── ProfilePage
```

**Shared:** `ToastHost`, `SessionExtendModal`, `Loader`, `ContentSaveBar`, editable lists/notes, `Icons`

---

## External Integrations

- **Transcription API** — async diarization + ASR
- **AWS Bedrock** — minutes, insights, live copilot
- **AWS Cognito** — authentication
- **Recall.ai** — meeting bot join + webhooks
- **S3 + DynamoDB** — persistence

---

## Config (BE env highlights)

`AWS_REGION`, `S3_BUCKET`, `DYNAMODB_TABLE`, `TRANSCRIPTION_API_URL`, `BEDROCK_MODEL_ID`, `COGNITO_*`, `RECALL_API_KEY`, `FEATURE_CODE_*`, `CORS_ORIGINS`

---

*Last updated: product snapshot from codebase.*
