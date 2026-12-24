from typing import List
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    query: str


class CitizenProfile(BaseModel):
    state: str = "Maharashtra"
    district: str = "Not specified"
    age: str = "Not specified"
    gender: str = "Not specified"
    occupation: str = "Not specified"
    category: str = "Not specified"
    annual_income: str = "Not specified"
    education: str = "Not specified"
    disability: str = "Not specified"
    marital_status: str = "Not specified"
    farmer_type: str = "Not specified"
    other_attributes: List[str] = Field(default_factory=list)


class EligibleScheme(BaseModel):
    scheme_name: str
    schemeCategory: str = "General Welfare"
    level: str = "State"
    details: str = "Refer to official scheme guidelines."
    benefits: str = "Information not available."
    eligibility: str = "Information not available."
    documents: str = "Information not available."
    application: str = "Information not available."
    official_website: str = "Information not available."
    passed_reasons: List[str] = Field(default_factory=list)


class IneligibleScheme(BaseModel):
    scheme_name: str
    schemeCategory: str = "General Welfare"
    level: str = "State"
    details: str = "Refer to official scheme guidelines."
    eligibility: str = "Information not available."
    failed_reasons: List[str] = Field(default_factory=list)


class Source(BaseModel):
    title: str
    department: str | None = None
    level: str | None = None
    beneficiaries: list | None = None
    categories: list | None = None
    score: float


class ChatResponse(BaseModel):
    citizen_profile: CitizenProfile = Field(default_factory=CitizenProfile)
    eligible: List[EligibleScheme] = Field(default_factory=list)
    ineligible: List[IneligibleScheme] = Field(default_factory=list)

    response: str | None = None
    query: str
    total_schemes: int = 0
    sources: List[Source] = Field(default_factory=list)

    error: str | None = None
    raw_response: str | None = None