from django.conf import settings
from django.contrib.admin.views.decorators import staff_member_required
from django.http import FileResponse, Http404, HttpResponseRedirect


@staff_member_required
def scan(request, slug: str, number: int):
    """Serve a page scan to staff: from local BOOKS_DIR in development, else redirect to R2."""
    if not slug.replace("-", "").isalnum():
        raise Http404
    path = settings.BOOKS_DIR / slug / "scans" / f"p-{number:03d}.png"
    if path.is_file():
        return FileResponse(path.open("rb"), content_type="image/png")
    if settings.SCANS_BASE_URL:
        return HttpResponseRedirect(f"{settings.SCANS_BASE_URL}/{slug}/p-{number:03d}.png")
    raise Http404("Scan not found")
