from datetime import timedelta
import time
from services.orchestrator import auth_utils

def test_password_hashing():
    password = "supersecurepassword123"
    hashed = auth_utils.hash_password(password)
    
    assert hashed != password
    assert auth_utils.verify_password(password, hashed) is True
    assert auth_utils.verify_password("wrongpassword", hashed) is False

def test_jwt_generation_and_decoding():
    payload = {"sub": "test@studio.com", "id": "user_123456"}
    token = auth_utils.create_access_token(payload, expires_delta=timedelta(minutes=5))
    
    decoded = auth_utils.decode_token(token)
    assert decoded is not None
    assert decoded["sub"] == "test@studio.com"
    assert decoded["id"] == "user_123456"

def test_invalid_jwt_decoding():
    invalid_token = "invalid.token.payload"
    decoded = auth_utils.decode_token(invalid_token)
    assert decoded is None

def test_expired_jwt_token():
    payload = {"sub": "expired@studio.com", "id": "user_expired"}
    token = auth_utils.create_access_token(payload, expires_delta=timedelta(seconds=-10))
    decoded = auth_utils.decode_token(token)
    assert decoded is None
