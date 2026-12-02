from typing import List
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=1)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    active: bool


class LoginResponse(BaseModel):
    user: UserResponse
    message: str


class MessageResponse(BaseModel):
    message: str


class DemoAccountInfo(BaseModel):
    name: str
    email: str
    password: str
    role: str


class DemoAccountsResponse(BaseModel):
    demo_mode: bool
    accounts: List[DemoAccountInfo]
