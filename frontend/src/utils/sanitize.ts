let domPurifyPromise: Promise<typeof import('dompurify').default> | null = null;

function loadDOMPurify() {
  domPurifyPromise ??= import('dompurify').then((mod) => mod.default ?? mod);
  return domPurifyPromise;
}

const ALLOWED_ELEMENTS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'p',
  'br',
  'hr',
  'blockquote',
  'strong',
  'b',
  'em',
  'i',
  'ul',
  'ol',
  'li',
  'code',
  'pre',
];

/**
 * Safely sanitize and insert rendered chapter HTML using the native Sanitizer API
 * when supported, falling back to lazy-loaded DOMPurify with matching rules.
 */
export async function safeSetHTML(el: HTMLElement, html: string): Promise<void> {
  const anyEl = el as HTMLElement & {
    setHTML?: (input: string, options?: { sanitizer?: { elements: string[]; attributes: string[] } }) => void;
  };

  if (typeof anyEl.setHTML === 'function') {
    try {
      anyEl.setHTML(html, {
        sanitizer: {
          elements: ALLOWED_ELEMENTS,
          attributes: [],
        },
      });
      return;
    } catch {
      // Fallback cleanly if browser has partial Sanitizer signature
    }
  }

  const DOMPurify = await loadDOMPurify();
  el.innerHTML = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...ALLOWED_ELEMENTS, '#text'],
    ALLOWED_ATTR: [],
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: false,
  });
}
