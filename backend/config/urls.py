from django.contrib import admin
from django.urls import path

from library.api import api
from library.views import scan

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", api.urls),
    path("scans/<slug:slug>/<int:number>/", scan, name="scan"),
]
