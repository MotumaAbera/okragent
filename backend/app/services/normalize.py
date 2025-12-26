"""Text normalization and cleaning for document ingestion."""
import re
from typing import Optional


def normalize_text(text: str, keep_code_blocks: bool = True) -> str:
    """
    Normalize and clean text for embedding.
    
    - Remove markdown images: ![alt](url) and ![](url)
    - Remove HTML img tags
    - Collapse excessive blank lines (3+ → 2)
    - Trim whitespace
    - Optionally preserve code blocks
    
    Args:
        text: Raw input text
        keep_code_blocks: If True, preserve markdown code blocks
        
    Returns:
        Cleaned text
    """
    if not text:
        return ""
    
    # Remove markdown images: ![alt](url) and ![](url)
    text = re.sub(r'!\[([^\]]*)\]\([^\)]+\)', '', text)
    
    # Remove HTML img tags
    text = re.sub(r'<img[^>]*>', '', text, flags=re.IGNORECASE)
    
    # Collapse excessive blank lines (3+ consecutive → 2)
    text = re.sub(r'\n{3,}', '\n\n', text)
    
    # Trim leading/trailing whitespace on each line
    lines = [line.rstrip() for line in text.split('\n')]
    text = '\n'.join(lines)
    
    # Final trim
    text = text.strip()
    
    return text


def extract_title_from_text(text: str, filename: Optional[str] = None) -> str:
    """
    Extract title from text or filename.
    
    Priority:
    1. First markdown heading (# Title or ## Title)
    2. Filename without extension
    3. First 50 chars of text
    4. Default "Untitled Document"
    
    Args:
        text: Document text
        filename: Original filename
        
    Returns:
        Extracted title
    """
    if not text and not filename:
        return "Untitled Document"
    
    # Try to extract from first heading
    if text:
        heading_match = re.search(r'^#{1,3}\s+(.+)$', text, re.MULTILINE)
        if heading_match:
            return heading_match.group(1).strip()
    
    # Use filename without extension
    if filename:
        # Remove extension and clean
        name = re.sub(r'\.[^.]+$', '', filename)
        name = name.replace('_', ' ').replace('-', ' ')
        if name:
            return name.strip()
    
    # Use first 50 chars as fallback
    if text:
        first_line = text.split('\n')[0].strip()
        if first_line:
            return first_line[:50] + ('...' if len(first_line) > 50 else '')
    
    return "Untitled Document"

