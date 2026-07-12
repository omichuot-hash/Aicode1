import os
import argparse
import hashlib
from services.orchestrator.infrastructure.plugin_sdk import PluginSandbox

def init_template(name: str, category: str, output_path: str):
    """
    Generates a starter plugin template.
    """
    template = f'''"""
Plugin: {name}
Category: {category}
Compatibility: FilmAI Studio >= 1.0.0
"""
from BasePlugin import BasePlugin
from plugin_hook import plugin_hook

class {name.replace("_", "").capitalize()}Plugin(BasePlugin):
    def __init__(self):
        super().__init__(
            name="{name}",
            version="1.0.0",
            category="{category}",
            platform_version="1.0.0"
        )
        self.register_hook("pre_render", self.on_pre_render)

    def on_pre_render(self, render_config):
        # Custom logic implementation
        render_config["processed_by"] = "{name}"
        return render_config

@plugin_hook("pre_tts")
def handle_pre_tts(text_payload):
    text_payload["text"] = text_payload.get("text", "") + " [Processed by {name}]"
    return text_payload
'''
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(template.strip())
    print(f"Created template plugin at: {output_path}")

def sign_plugin(file_path: str):
    """
    Appends a SHA-256 digital signature comment block to the plugin.
    """
    if not os.path.exists(file_path):
        print(f"Error: File '{file_path}' not found.")
        return

    with open(file_path, "r", encoding="utf-8") as f:
        lines = f.readlines()

    clean_content_lines = []
    for line in lines:
        if not line.strip().startswith("# SIGNATURE:"):
            clean_content_lines.append(line)

    clean_content = "".join(clean_content_lines)
    signature_hash = hashlib.sha256(clean_content.encode("utf-8")).hexdigest()

    # Append signature line to bottom of clean content
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(clean_content + f"\n\n# SIGNATURE: {signature_hash}\n")

    print(f"Signed plugin successfully. Signature hash: {signature_hash}")

def test_plugin(file_path: str, hook_name: str):
    """
    Executes dry-run verification inside PluginSandbox.
    """
    if not os.path.exists(file_path):
        print(f"Error: File '{file_path}' not found.")
        return

    with open(file_path, "r", encoding="utf-8") as f:
        code = f.read()

    # Verify signature first
    is_signed = PluginSandbox.verify_package_signature(code)
    print(f"Signature Verification: {'PASSED' if is_signed else 'FAILED (Unsigned or modified)'}")

    # Dry-run execution
    mock_payload = {"text": "Hello world", "resolution": "1920x1080"}
    try:
        res = PluginSandbox.execute_in_sandbox(code, hook_name, mock_payload)
        print(f"Sandbox Dry-run Execution on hook '{hook_name}' returned: {res}")
    except Exception as e:
        print(f"Sandbox Dry-run Execution FAILED: {str(e)}")

def generate_docs(file_path: str, output_path: str):
    """
    Parses plugin file docstrings to write markdown API docs.
    """
    if not os.path.exists(file_path):
        print(f"Error: File '{file_path}' not found.")
        return

    with open(file_path, "r", encoding="utf-8") as f:
        code = f.read()

    import ast
    tree = ast.parse(code)
    docstring = ast.get_docstring(tree) or "No plugin description provided."

    markdown = f"# Plugin API Documentation\n\n## Overview\n{docstring}\n\n## Hook Subscriptions\n"
    
    # Simple syntax analysis for hooks
    for node in ast.walk(tree):
        if isinstance(node, ast.ClassDef):
            markdown += f"\n### Class: {node.name}\n"
            class_doc = ast.get_docstring(node)
            if class_doc:
                markdown += f"{class_doc}\n"
        elif isinstance(node, ast.FunctionDef):
            # Check for decorator hooks
            is_hook = False
            for dec in node.decorator_list:
                if isinstance(dec, ast.Call) and getattr(dec.func, "id", "") == "plugin_hook":
                    is_hook = True
                    hook_val = getattr(dec.args[0], "value", getattr(dec.args[0], "s", ""))
                    markdown += f"\n- **Hook Listener:** `{hook_val}` (function `{node.name}`)\n"
            if not is_hook and node.name.startswith("on_"):
                markdown += f"\n- **Callback Method:** `{node.name}`\n"

    with open(output_path, "w", encoding="utf-8") as f:
        f.write(markdown)
    print(f"Generated markdown documentation at: {output_path}")

def main():
    parser = argparse.ArgumentParser(description="FilmAI Studio Plugin SDK Developer CLI Tool")
    subparsers = parser.add_subparsers(dest="command")

    # init
    init_parser = subparsers.add_parser("init")
    init_parser.add_argument("--name", required=True, help="Plugin name")
    init_parser.add_argument("--category", default="utility", help="Plugin category")
    init_parser.add_argument("--out", required=True, help="Output file path")

    # sign
    sign_parser = subparsers.add_parser("sign")
    sign_parser.add_argument("--file", required=True, help="Path to plugin python file")

    # test
    test_parser = subparsers.add_parser("test")
    test_parser.add_argument("--file", required=True, help="Path to plugin python file")
    test_parser.add_argument("--hook", required=True, help="Hook name to test run")

    # doc
    doc_parser = subparsers.add_parser("doc")
    doc_parser.add_argument("--file", required=True, help="Path to plugin python file")
    doc_parser.add_argument("--out", required=True, help="Output markdown path")

    args = parser.parse_args()

    if args.command == "init":
        init_template(args.name, args.category, args.out)
    elif args.command == "sign":
        sign_plugin(args.file)
    elif args.command == "test":
        test_plugin(args.file, args.hook)
    elif args.command == "doc":
        generate_docs(args.file, args.out)
    else:
        parser.print_help()

if __name__ == "__main__":
    main()
