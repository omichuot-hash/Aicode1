import logging
import json
from datetime import datetime, timezone
from typing import Dict, Any, Optional

SENSITIVE_KEYS = {"password", "token", "key", "secret", "url", "auth", "credential"}

class JSONFormatter(logging.Formatter):
    """
    JSON Log Formatter that filters out sensitive parameter keys.
    """
    def format(self, record: logging.LogRecord) -> str:
        log_data: Dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        
        # Include exception details if present
        if record.exc_info:
            log_data["exception"] = self.formatException(record.exc_info)
            
        # Filter and include extra attributes from standard fields
        if hasattr(record, "extra_attrs") and isinstance(record.extra_attrs, dict):
            clean_attrs = self.filter_sensitive_data(record.extra_attrs)
            log_data.update(clean_attrs)
            
        return json.dumps(log_data)

    def filter_sensitive_data(self, data: Any) -> Any:
        """
        Recursively filters out sensitive values from dictionaries.
        """
        if isinstance(data, dict):
            filtered = {}
            for k, v in data.items():
                if any(sec in k.lower() for sec in SENSITIVE_KEYS):
                    filtered[k] = "[REDACTED]"
                else:
                    filtered[k] = self.filter_sensitive_data(v)
            return filtered
        elif isinstance(data, list):
            return [self.filter_sensitive_data(item) for item in data]
        return data

def setup_structured_logging(level: str = "INFO") -> logging.Logger:
    """
    Sets up JSON structured logging engine.
    """
    logger = logging.getLogger("filmai_studio")
    logger.setLevel(getattr(logging, level.upper(), logging.INFO))
    
    # Avoid duplicate handlers
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JSONFormatter())
        logger.addHandler(handler)
        
    return logger

# Singleton structured logger reference
studio_logger = setup_structured_logging()
