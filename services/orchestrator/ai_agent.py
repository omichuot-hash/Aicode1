import re
from typing import List, Dict

# Regex matching standard script formatting: SCENE SETTING (INT. / EXT.)
SCENE_HEADER_PATTERN = re.compile(r"^(INT\.|EXT\.)\s+(.+)\s+-\s+(DAY|NIGHT|ANYTIME)", re.IGNORECASE)

# Regex matching character headers (uppercase names)
CHARACTER_HEADER_PATTERN = re.compile(r"^[A-Z0-9\s]+$")

def parse_screenplay_script(raw_text: str) -> List[Dict]:
    """
    Parses raw screenplay formatting lines, auto-detecting scenes and characters.
    """
    lines = raw_text.strip().split("\n")
    scenes = []
    
    current_scene = None
    current_character = None
    
    for line in lines:
        line = line.strip()
        if not line:
            continue
            
        # 1. Match Scene Heading INT/EXT
        header_match = SCENE_HEADER_PATTERN.match(line)
        if header_match:
            if current_scene:
                scenes.append(current_scene)
                
            setting, location, time_of_day = header_match.groups()
            current_scene = {
                "title": f"{setting} {location}",
                "setting": setting.upper(),
                "location": location.strip().upper(),
                "time_of_day": time_of_day.upper(),
                "dialogue_cards": [],
                "characters": set()
            }
            current_character = None
            continue
            
        # If we are not inside a scene, ignore dialogue parsing
        if not current_scene:
            continue
            
        # 2. Match Character speaker lines (all caps lines)
        if CHARACTER_HEADER_PATTERN.match(line) and not line.startswith("INT.") and not line.startswith("EXT."):
            current_character = line
            current_scene["characters"].add(line)
            continue
            
        # 3. Match Dialogue script text (lines immediately following character names)
        if current_character and line:
            current_scene["dialogue_cards"].append({
                "character": current_character,
                "text": line
            })
            # Clear character trigger after speech to prevent contiguous dialogue joins
            current_character = None
            
    if current_scene:
        scenes.append(current_scene)
        
    # Convert character sets to list format for JSON outputs
    for s in scenes:
        s["characters"] = list(s["characters"])
        
    return scenes
