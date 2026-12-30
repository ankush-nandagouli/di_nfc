from django.contrib import admin
from django.urls import path
from cards import views

urlpatterns = [
    # Reserved system routes MUST come before <slug:slug>/
    path("", views.platform_landing, name="home"),
    path("admin/", admin.site.urls),
    path("manage/write-nfc/", views.nfc_writer_view, name="nfc_writer"),
    path("go/<int:link_id>/", views.track_link_click, name="track_link"),

    # Public tenant card routes
    path("<slug:slug>/vcard/", views.download_vcard, name="download_vcard"),
    path("<slug:slug>/", views.business_card_view, name="business_page"),
]