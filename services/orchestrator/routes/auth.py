import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator.config import settings
from services.orchestrator import schemas, models, auth_utils
from pydantic import BaseModel

class RefreshRequest(BaseModel):
    refresh_token: str

router = APIRouter(prefix="/auth", tags=["Authentication"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login-form-fallback")

async def get_current_user(
    token: str = Depends(oauth2_scheme), 
    db: AsyncSession = Depends(get_db)
) -> models.User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = auth_utils.decode_token(token)
    if payload is None or payload.get("refresh") is True:
        raise credentials_exception
    
    email: str = payload.get("sub")
    user_id: str = payload.get("id")
    if email is None or user_id is None:
        raise credentials_exception
    
    try:
        parsed_user_id = uuid.UUID(user_id)
    except ValueError:
        raise credentials_exception
        
    result = await db.execute(select(models.User).where(models.User.id == parsed_user_id))
    user = result.scalars().first()
    if user is None or not getattr(user, "is_active", True):
        raise credentials_exception
    return user

@router.post("/register", response_model=schemas.UserResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: schemas.UserRegister, db: AsyncSession = Depends(get_db)):
    # Check if user email already exists
    result = await db.execute(select(models.User).where(models.User.email == payload.email))
    existing_user = result.scalars().first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email address already registered"
        )
    
    # Create new User
    hashed_pwd = auth_utils.hash_password(payload.password)
    new_user = models.User(
        email=payload.email,
        password_hash=hashed_pwd,
        role="editor"
    )
    db.add(new_user)
    await db.flush() # Flush to populate new_user.id
    
    # Create default Personal Workspace
    new_workspace = models.Workspace(
        name=f"{payload.name}'s Workspace",
        credits=settings.DEFAULT_CREDITS
    )
    db.add(new_workspace)
    await db.flush() # Populate new_workspace.id
    
    # Assign User as Workspace Owner
    member_link = models.WorkspaceMember(
        workspace_id=new_workspace.id,
        user_id=new_user.id,
        role="Owner"
    )
    db.add(member_link)
    
    # Write initial credits grant ledger record
    initial_grant = models.BillingLedger(
        workspace_id=new_workspace.id,
        amount=settings.DEFAULT_CREDITS,
        transaction_type="topup",
        reference="initial_registration_grant"
    )
    db.add(initial_grant)
    
    await db.commit()
    await db.refresh(new_user)
    return new_user

@router.post("/login", response_model=schemas.Token)
async def login(payload: schemas.UserLogin, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.User).where(models.User.email == payload.email))
    user = result.scalars().first()
    if not user or not auth_utils.verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token = auth_utils.create_access_token(
        data={"sub": user.email, "id": str(user.id)}
    )
    refresh_token = auth_utils.create_refresh_token(
        data={"sub": user.email, "id": str(user.id)}
    )
    
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }

@router.post("/refresh", response_model=schemas.Token)
async def refresh_token_endpoint(
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db)
):
    payload = auth_utils.decode_token(body.refresh_token)
    if payload is None or payload.get("refresh") is not True:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    user_id: str = payload.get("id")
    
    try:
        parsed_user_id = uuid.UUID(user_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user ID format",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    result = await db.execute(select(models.User).where(models.User.id == parsed_user_id))
    user = result.scalars().first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    new_access_token = auth_utils.create_access_token(
        data={"sub": user.email, "id": str(user.id)}
    )
    new_refresh_token = auth_utils.create_refresh_token(
        data={"sub": user.email, "id": str(user.id)}
    )
    
    return {
        "access_token": new_access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer"
    }

@router.get("/me", response_model=schemas.UserResponse)
async def get_me(current_user: models.User = Depends(get_current_user)):
    return current_user
