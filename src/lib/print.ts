/**
 * Prints a DOM subtree in place (without opening a popup).
 *
 * A clean copy of the source node is mounted on <body> under the supplied sheet id
 * and the body receives `bodyClass` while printing. The matching print rules in
 * index.css hide the rest of the application and lay the cloned paper out for A4.
 */
export function printDocumentContent(sourceId: string, sheetId: string, bodyClass: string): void {
  const source = document.getElementById(sourceId);
  if (!source) return;

  const sheet = document.createElement('div');
  sheet.id = sheetId;

  const copy = source.cloneNode(true) as HTMLElement;
  copy.removeAttribute('id');
  copy.querySelectorAll('[data-print-hide]').forEach((el) => el.remove());
  sheet.appendChild(copy);

  document.body.appendChild(sheet);
  document.body.classList.add(bodyClass);

  const cleanup = () => {
    sheet.remove();
    document.body.classList.remove(bodyClass);
  };

  window.addEventListener('afterprint', cleanup, { once: true });
  try {
    window.print();
  } finally {
    window.removeEventListener('afterprint', cleanup);
    cleanup();
  }
}
