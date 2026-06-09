from enum import Enum
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, model_validator


class SpeakerMode(str, Enum):
    auto = "auto"
    exact = "exact"
    range = "range"


class UploadUrlRequest(BaseModel):
    fileName: str
    contentType: str
    language: str
    speakerMode: SpeakerMode = SpeakerMode.auto
    numSpeakers: Optional[int] = None
    minSpeakers: Optional[int] = None
    maxSpeakers: Optional[int] = None

    @model_validator(mode="after")
    def validate_speaker_fields(self) -> "UploadUrlRequest":
        if self.speakerMode == SpeakerMode.exact:
            if self.numSpeakers is None:
                raise ValueError("numSpeakers is required when speakerMode is exact")
            if self.minSpeakers is not None or self.maxSpeakers is not None:
                raise ValueError(
                    "minSpeakers and maxSpeakers must not be set when speakerMode is exact"
                )
        elif self.speakerMode == SpeakerMode.range:
            if self.minSpeakers is None or self.maxSpeakers is None:
                raise ValueError(
                    "minSpeakers and maxSpeakers are required when speakerMode is range"
                )
            if self.maxSpeakers < self.minSpeakers:
                raise ValueError("maxSpeakers must be greater than or equal to minSpeakers")
            if self.numSpeakers is not None:
                raise ValueError("numSpeakers must not be set when speakerMode is range")
        return self


class UploadUrlResponse(BaseModel):
    jobId: str
    uploadUrl: str
    s3Key: str
    expiresIn: int = 600


class StartJobResponse(BaseModel):
    jobId: str
    status: str
    transcriptionJobId: str
    message: str


class RenameJobRequest(BaseModel):
    fileName: str = Field(min_length=1, max_length=255)


class RenameJobResponse(BaseModel):
    jobId: str
    fileName: str


class JobStatusResponse(BaseModel):
    jobId: str
    status: str
    progressMessage: Optional[str] = None
    errorMessage: Optional[str] = None


class AudioUrlResponse(BaseModel):
    jobId: str
    url: str
    expiresIn: int = 18000


class TranscriptSegment(BaseModel):
    start: float
    end: float
    startLabel: str
    endLabel: str
    speaker: str
    displaySpeaker: str
    text: str


class TranscriptResponse(BaseModel):
    jobId: str
    status: str
    speakerMap: dict[str, str]
    transcript: list[TranscriptSegment]


class SpeakerMapUpdateRequest(BaseModel):
    speakerMap: dict[str, str]


class SpeakerMapResponse(BaseModel):
    jobId: str
    speakerMap: dict[str, str]


class MomGenerateRequest(BaseModel):
    includeSummary: bool = True
    includeActionItems: bool = True
    includeDecisions: bool = True
    includeRisks: bool = True
    includeSpeakerInsights: bool = True
    includeMeetingInsights: bool = True


class MomFormatRequest(BaseModel):
    formatType: Literal["newspaper", "executive_brief", "email_recap", "bullet_brief", "social_post"]


class CustomPromptRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=2000)


class Visualization(BaseModel):
    type: Literal["bar", "pie", "line", "kpi", "donut"] = "bar"
    title: str = ""
    labels: list[str] = Field(default_factory=list)
    values: list[float] = Field(default_factory=list)
    unit: str = ""


class CustomContentItem(BaseModel):
    id: str
    prompt: str
    title: str
    content: str


class CustomInsightItem(BaseModel):
    id: str
    prompt: str
    title: str
    summary: str = ""
    visualizations: list[Visualization] = Field(default_factory=list)
    highlights: list[str] = Field(default_factory=list)


class ActionItem(BaseModel):
    task: str
    owner: str
    deadline: Optional[str] = None
    priority: Literal["low", "medium", "high"] = "medium"


class SpeakerInsight(BaseModel):
    speaker: str
    main_points: list[str]
    sentiment: Literal["neutral", "positive", "concerned", "negative"] = "neutral"


class TalkBalance(BaseModel):
    speaker: str
    share_pct: int = 0


class ResponseAnalysis(BaseModel):
    positive_pct: int = 0
    negative_pct: int = 0
    neutral_pct: int = 0
    summary: str = ""


class MeetingInsights(BaseModel):
    overall_sentiment: Literal["positive", "neutral", "negative", "mixed"] = "neutral"
    engagement_score: int = 0
    decision_count: int = 0
    action_count: int = 0
    risk_level: Literal["low", "medium", "high"] = "low"
    behavioral_insights: list[str] = Field(default_factory=list)
    response_analysis: ResponseAnalysis = Field(default_factory=ResponseAnalysis)
    key_themes: list[str] = Field(default_factory=list)
    talk_balance: list[TalkBalance] = Field(default_factory=list)


class MomFormat(BaseModel):
    type: str
    title: str
    content: str


class SentimentPoint(BaseModel):
    time: float = 0
    agentSentiment: float = 50
    customerSentiment: float = 50
    tension: float = 0


class ConversationBreakdown(BaseModel):
    totalTalkTime: str = ""
    agentTalkPercent: float = 0
    customerTalkPercent: float = 0
    silencePercent: float = 0
    overlapPercent: float = 0
    longestMonologueSpeaker: Optional[str] = None
    longestMonologueDuration: Optional[str] = None
    averageResponseTime: Optional[str] = None


class SignalItem(BaseModel):
    label: str = ""
    value: str = ""
    severity: Literal["good", "neutral", "warning", "bad"] = "neutral"


class CriticalMoment(BaseModel):
    id: str = ""
    time: str = ""
    event: str = ""
    severity: Literal["low", "medium", "high", "critical"] = "medium"
    note: str = ""
    speaker: Optional[str] = None
    quote: Optional[str] = None


class OutcomePrediction(BaseModel):
    conversionLikelihood: float = 0
    conversionLabel: str = ""
    escalationRisk: float = 0
    escalationLabel: str = ""
    followUpUrgency: float = 0
    followUpLabel: str = ""
    predictionConfidence: float = 0


class EvidenceSnippet(BaseModel):
    id: str = ""
    quote: str = ""
    time: str = ""
    speaker: str = ""
    sentiment: Optional[Literal["positive", "neutral", "negative"]] = None


class CallInsightsData(BaseModel):
    id: str = ""
    generatedAt: str = ""
    packKey: str = "sales_call_review"
    overallCallScore: float = 0
    agentPerformance: float = 0
    customerSentiment: float = 0
    riskEscalationIndex: float = 0
    resolutionProbability: float = 0
    complianceScore: float = 0
    sentimentTimeline: list[SentimentPoint] = Field(default_factory=list)
    conversationBreakdown: ConversationBreakdown = Field(default_factory=ConversationBreakdown)
    agentQualitySignals: list[SignalItem] = Field(default_factory=list)
    customerBehaviorSignals: list[SignalItem] = Field(default_factory=list)
    keyInsights: list[str] = Field(default_factory=list)
    coachingOpportunities: list[str] = Field(default_factory=list)
    criticalMoments: list[CriticalMoment] = Field(default_factory=list)
    outcomePrediction: OutcomePrediction = Field(default_factory=OutcomePrediction)
    managerSummary: str = ""
    nextBestActions: list[str] = Field(default_factory=list)
    evidenceSnippets: list[EvidenceSnippet] = Field(default_factory=list)


class CallInsightsGenerateRequest(BaseModel):
    insightPackKey: Literal[
        "sales_call_review", "support_qa", "collections_review", "compliance_watch"
    ] = "sales_call_review"
    prompt: str = Field(default="", max_length=4000)
    analysisDepth: Literal["quick", "standard", "deep"] = "standard"
    includeEvidenceSnippets: bool = True
    includeCoachingActions: bool = True
    includeRiskEvents: bool = True


class MomContent(BaseModel):
    title: str = ""
    summary: str = ""
    attendees_detected: list[str] = Field(default_factory=list)
    key_discussion_points: list[str] = Field(default_factory=list)
    decisions: list[str] = Field(default_factory=list)
    action_items: list[ActionItem] = Field(default_factory=list)
    risks_or_blockers: list[str] = Field(default_factory=list)
    follow_up_questions: list[str] = Field(default_factory=list)
    speaker_insights: list[SpeakerInsight] = Field(default_factory=list)
    meeting_insights: Optional[MeetingInsights] = None
    formats: list[MomFormat] = Field(default_factory=list)
    custom_content: list[CustomContentItem] = Field(default_factory=list)
    custom_insights: list[CustomInsightItem] = Field(default_factory=list)
    call_insights: Optional[CallInsightsData] = None


class MomResponse(BaseModel):
    jobId: str
    status: str
    mom: MomContent


class JobListItem(BaseModel):
    jobId: str
    fileName: str
    language: str
    status: str
    createdAt: str


class JobListResponse(BaseModel):
    jobs: list[JobListItem]


class DeleteJobResponse(BaseModel):
    jobId: str
    deleted: bool
    message: str


class HealthResponse(BaseModel):
    status: str
    service: str
    ready: bool = True
    configErrors: list[str] = Field(default_factory=list)


class RawJsonResponse(BaseModel):
    jobId: str
    data: Any
