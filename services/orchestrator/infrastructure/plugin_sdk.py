import hashlib
import sys
from typing import Dict, Any, List, Callable

class BasePlugin:
    """
    Enterprise Base Interface for FilmAI SDK Plugins.
    """
    def __init__(self, name: str, version: str, category: str, platform_version: str = "1.0.0"):
        self.name = name
        self.version = version
        self.category = category
        self.platform_version = platform_version
        self.hooks: Dict[str, List[Callable]] = {}

    def register_hook(self, hook_name: str, callback: Callable):
        if hook_name not in self.hooks:
            self.hooks[hook_name] = []
        self.hooks[hook_name].append(callback)

def plugin_hook(hook_name: str):
    """
    Decorator to easily register hook callback hooks in SDK plugins.
    """
    def decorator(func: Callable):
        func.__hook_name__ = hook_name
        return func
    return decorator

class PluginSandbox:
    """
    Enterprise-grade sandbox wrapper for dynamic code loading, package signature checks,
    and resource scope isolation to support safe execution of marketplace packages.
    """
    FORBIDDEN_KEYWORDS = [
        "os.system", "subprocess", "eval(", "exec(", "shutil", "socket",
        "urllib", "requests", "webbrowser", "ctypes", "builtins.__import__"
    ]

    @classmethod
    def verify_package_signature(cls, code_content: str) -> bool:
        """
        Verify if the package has a valid SHA-256 digital signature block.
        Expected format in the file: # SIGNATURE: <sha256_hash>
        """
        sig_index = code_content.find("# SIGNATURE:")
        if sig_index == -1:
            return False

        # Extract the signature hash value
        sig_line = code_content[sig_index:]
        provided_sig = sig_line.split("# SIGNATURE:")[1].strip()

        # Extract exact clean content before the signature block
        clean_content = code_content[:sig_index]
        calculated_hash = hashlib.sha256(clean_content.encode("utf-8")).hexdigest()

        return provided_sig == calculated_hash

    @classmethod
    def execute_in_sandbox(cls, code_content: str, hook_name: str, *args, **kwargs) -> Any:
        """
        Executes code inside a restricted globals namespace sandbox ensuring resource isolation.
        """
        # 1. Inspect code content for forbidden calls (Static Analysis)
        for keyword in cls.FORBIDDEN_KEYWORDS:
            if keyword in code_content:
                raise PermissionError(f"Security Sandbox Violation: Use of forbidden keyword '{keyword}' is blocked.")

        # 2. Setup restricted globals namespace
        sandbox_globals = {
            "__builtins__": {
                "abs": abs, "all": all, "any": any, "bool": bool, "dict": dict,
                "enumerate": enumerate, "filter": filter, "float": float, "hash": hash,
                "int": int, "isinstance": isinstance, "len": len, "list": list,
                "map": map, "max": max, "min": min, "next": next, "range": range,
                "round": round, "set": set, "sorted": sorted, "str": str, "sum": sum,
                "tuple": tuple, "zip": zip, "print": lambda *a, **k: None
            },
            "BasePlugin": BasePlugin,
            "plugin_hook": plugin_hook
        }
        sandbox_locals = {}

        try:
            # Execute script inside sandbox
            exec(code_content, sandbox_globals, sandbox_locals)
            
            # Find and execute matching hook callback
            for obj in sandbox_locals.values():
                # Check for callback functions decorated with __hook_name__
                if callable(obj) and getattr(obj, "__hook_name__", None) == hook_name:
                    return obj(*args, **kwargs)
                
                # Check for instantiated classes inheriting from BasePlugin
                elif isinstance(obj, BasePlugin):
                    if hook_name in obj.hooks:
                        res = None
                        for cb in obj.hooks[hook_name]:
                            res = cb(*args, **kwargs)
                        return res

            # Fallback direct function match by name
            if hook_name in sandbox_locals and callable(sandbox_locals[hook_name]):
                return sandbox_locals[hook_name](*args, **kwargs)

            return None
        except Exception as e:
            raise RuntimeError(f"Sandbox Execution Error: {str(e)}")
