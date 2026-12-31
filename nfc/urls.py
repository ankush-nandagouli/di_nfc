from django.contrib import admin
from django.urls import path
from cards import views

urlpatterns = [
    # Reserved system routes MUST come before <slug:slug>/
    path("", views.platform_landing, name="home"),
    path("admin/", admin.site.urls),
    path("manage/write-nfc/", views.nfc_writer_view, name="nfc_writer"),
    path("go/<int:link_id>/", views.track_link_click, name="track_link"),
# Staff Dashboard (HTMX)
    path("manage/", views.staff_dashboard_view, name="staff_dashboard"),
    path("manage/cards-list/", views.hx_dashboard_cards, name="hx_dashboard_cards"),
    # Public tenant card routes
    path("<slug:slug>/vcard/", views.download_vcard, name="download_vcard"),
    path("<slug:slug>/", views.business_card_view, name="business_page"),
    # HTMX Business & Catalogue Studio (Staff-only)
    path("manage/create/", views.business_create_view, name="business_create"),
    path("manage/<slug:slug>/studio/", views.business_studio_view, name="business_studio"),
    path("manage/<slug:slug>/update/", views.hx_update_business, name="hx_update_business"),
    path("manage/<slug:slug>/preview/", views.hx_live_preview, name="hx_live_preview"),
    path("manage/<slug:slug>/links/add/", views.hx_add_link, name="hx_add_link"),
    path("manage/links/<int:link_id>/delete/", views.hx_delete_link, name="hx_delete_link"),
    path("manage/<slug:slug>/catalogue/add/", views.hx_add_catalogue_item, name="hx_add_catalogue_item"),
    path("manage/catalogue/<int:item_id>/delete/", views.hx_delete_catalogue_item, name="hx_delete_catalogue_item"),
]