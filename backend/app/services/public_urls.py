"""
Storage links a browser opens, at the address a browser can reach.

The Supabase client signs a link on SUPABASE_URL, the address the API itself
reaches Supabase at. On a hosted project that is public, but a self-hosted
API reaches its Supabase inside the compose network (http://supabase:8000,
selfhost/docker-compose.yml), which no browser can open. SUPABASE_PUBLIC_URL
names the same gateway as browsers reach it, and every signed link the API
hands out goes through `for_browser`. Unset, links are left as they are.
"""

from app.config import get_settings


def for_browser(url: str | None) -> str | None:
    """`url` with its SUPABASE_URL prefix swapped for SUPABASE_PUBLIC_URL. A
    link on any other host, or with no public address set, is unchanged: the
    token in a signed link is bound to its path, never its host."""
    settings = get_settings()
    public = (settings.supabase_public_url or "").rstrip("/")
    internal = (settings.supabase_url or "").rstrip("/")
    if not url or not public or not internal or public == internal:
        return url
    if url == internal or url.startswith((internal + "/", internal + "?")):
        return public + url[len(internal):]
    return url
