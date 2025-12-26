"""Structure-aware text chunking for embeddings."""
import re
from typing import List, Dict, Tuple


def chunk_by_headings(text: str) -> List[Tuple[str, str]]:
    """
    Split text by markdown headings.
    
    Returns:
        List of (heading, content) tuples
    """
    if not text:
        return []
    
    # Pattern to match markdown headings (##, ###, etc.)
    heading_pattern = r'^(#{2,3})\s+(.+)$'
    
    sections = []
    current_heading = None
    current_content = []
    
    for line in text.split('\n'):
        heading_match = re.match(heading_pattern, line)
        if heading_match:
            # Save previous section
            if current_heading is not None:
                sections.append((current_heading, '\n'.join(current_content).strip()))
            
            # Start new section
            current_heading = heading_match.group(2).strip()
            current_content = []
        else:
            current_content.append(line)
    
    # Save last section
    if current_heading is not None:
        sections.append((current_heading, '\n'.join(current_content).strip()))
    
    # If no headings found, return entire text
    if not sections:
        return [("", text)]
    
    return sections


def chunk_text_by_chars(
    text: str,
    target_size: int = 900,
    overlap: int = 150,
    max_size: int = 1200,
    min_size: int = 250
) -> List[Dict[str, any]]:
    """
    Chunk text by character count with overlap.
    
    Args:
        text: Text to chunk
        target_size: Target chunk size in characters
        overlap: Overlap between chunks in characters
        max_size: Maximum chunk size
        min_size: Minimum chunk size (smaller chunks will be merged)
        
    Returns:
        List of chunks with metadata
    """
    if not text:
        return []
    
    chunks = []
    start = 0
    chunk_index = 0
    
    while start < len(text):
        # Calculate end position
        end = start + target_size
        
        # If this would be the last chunk and it's too small, extend it
        if end >= len(text):
            end = len(text)
        else:
            # Try to break at sentence/paragraph boundary
            # Look for period, newline, or space within last 100 chars
            search_start = max(start, end - 100)
            search_text = text[search_start:end + 100]
            
            # Try paragraph break first
            para_break = search_text.rfind('\n\n')
            if para_break != -1:
                end = search_start + para_break + 2
            else:
                # Try sentence break
                sentence_break = search_text.rfind('. ')
                if sentence_break != -1:
                    end = search_start + sentence_break + 2
                else:
                    # Try any newline
                    newline = search_text.rfind('\n')
                    if newline != -1:
                        end = search_start + newline + 1
                    else:
                        # Try space
                        space = search_text.rfind(' ')
                        if space != -1:
                            end = search_start + space + 1
        
        # Extract chunk
        chunk_text = text[start:end].strip()
        
        # Only add if non-empty and meets minimum size
        if chunk_text and (len(chunk_text) >= min_size or end >= len(text)):
            chunks.append({
                "chunk_index": chunk_index,
                "chunk_text": chunk_text,
                "start_char": start,
                "end_char": end,
                "size": len(chunk_text)
            })
            chunk_index += 1
        
        # Move to next position with overlap
        if end >= len(text):
            break
        start = end - overlap
        
        # Ensure we're making progress
        if start <= 0:
            start = end
    
    # Merge very small chunks with neighbors
    merged_chunks = []
    i = 0
    while i < len(chunks):
        chunk = chunks[i]
        
        # If chunk is too small and not the last one, try to merge with next
        if chunk["size"] < min_size and i < len(chunks) - 1:
            next_chunk = chunks[i + 1]
            merged_text = chunk["chunk_text"] + "\n\n" + next_chunk["chunk_text"]
            merged_chunks.append({
                "chunk_index": len(merged_chunks),
                "chunk_text": merged_text,
                "start_char": chunk["start_char"],
                "end_char": next_chunk["end_char"],
                "size": len(merged_text)
            })
            i += 2  # Skip next chunk since we merged it
        else:
            merged_chunks.append({
                **chunk,
                "chunk_index": len(merged_chunks)
            })
            i += 1
    
    return merged_chunks


def structure_aware_chunking(
    text: str,
    target_size: int = 900,
    overlap: int = 150,
    max_size: int = 1200,
    min_size: int = 250
) -> List[Dict[str, any]]:
    """
    Structure-aware chunking: split by headings first, then chunk each section.
    
    Args:
        text: Input text
        target_size: Target chunk size in characters
        overlap: Overlap between chunks
        max_size: Maximum chunk size
        min_size: Minimum chunk size
        
    Returns:
        List of chunks with heading context
    """
    if not text:
        return []
    
    # Split by headings
    sections = chunk_by_headings(text)
    
    # If no headings or only one section, use simple chunking
    if len(sections) <= 1:
        return chunk_text_by_chars(text, target_size, overlap, max_size, min_size)
    
    # Process each section
    all_chunks = []
    for heading, content in sections:
        if not content:
            continue
        
        # Chunk this section
        section_chunks = chunk_text_by_chars(content, target_size, overlap, max_size, min_size)
        
        # Add heading context to each chunk
        for chunk in section_chunks:
            all_chunks.append({
                **chunk,
                "chunk_index": len(all_chunks),
                "heading_context": heading
            })
    
    return all_chunks

