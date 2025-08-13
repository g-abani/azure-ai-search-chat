import { v4 as uuidv4 } from 'uuid';

export function generateId(): string {
  return uuidv4();
}

export function sanitizeInput(input: string): string {
  return input.trim().replace(/[<>]/g, '');
}

export function formatTimestamp(date: Date): string {
  return date.toISOString();
}

export function truncateText(text: string, maxLength: number = 200): string {
  if (text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength) + '...';
}

export function extractHighlights(text: string, searchTerm: string): string[] {
  const highlights: string[] = [];
  const regex = new RegExp(`(.{0,50})(${searchTerm})(.{0,50})`, 'gi');
  let match;

  while ((match = regex.exec(text)) !== null) {
    highlights.push(`...${match[1]}<mark>${match[2]}</mark>${match[3]}...`);
  }

  return highlights.length > 0 ? highlights : [truncateText(text)];
}

export function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  
  return text.replace(/[&<>"']/g, (m) => map[m]);
}
