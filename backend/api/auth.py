"""Authentication API endpoints"""
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from core.security import authenticate_user, create_access_token, get_current_user, User
from fastapi import Depends

router = APIRouter()


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: dict


@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest):
    user = authenticate_user(request.username, request.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )

    token = create_access_token({"sub": user["username"], "role": user["role"]})

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user={
            "username": user["username"],
            "role": user["role"],
            "full_name": user["full_name"],
        }
    )


@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return {
        "username": current_user.username,
        "role": current_user.role,
        "full_name": current_user.full_name,
    }
