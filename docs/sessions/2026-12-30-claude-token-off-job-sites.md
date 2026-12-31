# 2026-12-30: The Claude token stays off job sites

What changed (issue 574): the panel on top of a page no longer offers Connect Your AI, and the service worker refuses the three token requests from any frame.

Decisions: the whole section is replaced, ChatGPT's prompt too, though that one holds no token: one plain sentence beats half a section, and its server address comes from the refused request. The refusal in the service worker is the real guard; hiding the section only explains it.

Left: nothing.
