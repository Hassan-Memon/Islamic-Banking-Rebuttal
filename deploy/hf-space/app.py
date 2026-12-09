"""Hugging Face Space entry point for the Django admin + API.

The free hardware here is ZeroGPU, whose startup check needs a Gradio app with one @spaces.GPU
function. So a one-line Gradio page is launched, and requests for /admin, /api and /static are
handed to Django (WSGI, via a2wsgi) inside the same server. Gradio is otherwise unused.
Settings come from the Space's variables and secrets (DATABASE_URL, DJANGO_SECRET_KEY, ...).
"""
import os
import subprocess
import sys

import gradio as gr
import spaces
from a2wsgi import WSGIMiddleware
from starlette.routing import Mount, Router

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
subprocess.run([sys.executable, "manage.py", "collectstatic", "--noinput", "-v", "0"], check=True)

from django.core.wsgi import get_wsgi_application  # noqa: E402  (after settings are in place)

django_app = WSGIMiddleware(get_wsgi_application())
DJANGO_PREFIXES = ("/admin", "/api", "/static")


@spaces.GPU
def _unused():
    """Never called; satisfies the ZeroGPU startup check."""


with gr.Blocks(title="IBR admin") as demo:
    gr.Markdown("Admin: [/admin/](/admin/)")

app, _, _ = demo.launch(server_name="0.0.0.0", server_port=7860, ssr_mode=False, prevent_thread_lock=True)
gradio_routes = Router(routes=list(app.router.routes))


async def dispatch(scope, receive, send):
    path = scope.get("path", "")
    if scope["type"] == "http" and path.startswith(DJANGO_PREFIXES):
        return await django_app(scope, receive, send)
    return await gradio_routes(scope, receive, send)


app.router.routes.insert(0, Mount("", app=dispatch))
demo.block_thread()
