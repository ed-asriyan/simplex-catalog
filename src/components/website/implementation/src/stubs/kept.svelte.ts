// STUB of what the browser keeps for the visitor beside their filters and labels: the theme they chose (US-A17)
// and the columns they hid (US-B58, US-D26). It is kept until the page is closed, for the stages after this one
// to keep it in the browser, through the storage port.

export const kept = $state<{ theme: 'light' | 'dark' | null; hidden: Record<string, string[]> }>({ theme: null, hidden: {} });
