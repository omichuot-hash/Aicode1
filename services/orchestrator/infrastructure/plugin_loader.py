import os
import importlib.util
from typing import Dict, Any, List, Callable
from services.orchestrator.infrastructure.logging_engine import studio_logger

class PluginLoader:
    """
    Dynamic Loader for Platform Extensibility Plugins.
    Searches a local folder for custom python hook modules.
    """
    def __init__(self, plugins_dir: str = "plugins"):
        self.plugins_dir = plugins_dir
        self.plugins: Dict[str, Any] = {}
        # Registered hook lists
        self.hooks: Dict[str, List[Callable]] = {
            "pre_render": [],
            "post_render": [],
            "pre_tts": [],
            "post_tts": []
        }
        os.makedirs(self.plugins_dir, exist_ok=True)

    def load_all_plugins(self) -> None:
        """
        Scans directory and dynamically imports modules.
        """
        if not os.path.exists(self.plugins_dir):
            return
            
        for item in os.listdir(self.plugins_dir):
            if item.endswith(".py") and not item.startswith("__"):
                plugin_name = os.path.splitext(item)[0]
                module_path = os.path.join(self.plugins_dir, item)
                
                try:
                    spec = importlib.util.spec_from_file_location(plugin_name, module_path)
                    if spec and spec.loader:
                        module = importlib.util.module_from_spec(spec)
                        spec.loader.exec_module(module)
                        
                        # Register plugin instance
                        self.plugins[plugin_name] = module
                        
                        # Inspect hooks triggers
                        for hook in self.hooks.keys():
                            if hasattr(module, hook):
                                self.hooks[hook].append(getattr(module, hook))
                                
                        studio_logger.info(
                            f"Plugin successfully loaded and registered",
                            extra={"extra_attrs": {"plugin_name": plugin_name}}
                        )
                except Exception as e:
                    studio_logger.error(
                        f"Failed to load dynamic plugin",
                        extra={"extra_attrs": {"plugin_name": plugin_name, "error": str(e)}}
                    )

    def run_hooks(self, hook_name: str, *args, **kwargs) -> None:
        """
        Synchronously runs all hook callbacks matching name.
        """
        callbacks = self.hooks.get(hook_name, [])
        for cb in callbacks:
            try:
                cb(*args, **kwargs)
            except Exception as e:
                studio_logger.error(
                    f"Error running hook callback",
                    extra={"extra_attrs": {"hook": hook_name, "error": str(e)}}
                )

# Singleton Plugin Loader reference
plugin_system = PluginLoader()
