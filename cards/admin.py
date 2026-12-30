from django.contrib import admin
from django.utils.html import format_html
from django.urls import reverse
from .models import BusinessPage, CatalogueCategory, CatalogueItem, CustomLink, TapLog


class CustomLinkInline(admin.TabularInline):
    model = CustomLink
    extra = 1
    fields = ("order", "is_featured", "icon", "title", "subtitle", "url", "clicks")
    readonly_fields = ("clicks",)


class CatalogueCategoryInline(admin.TabularInline):
    model = CatalogueCategory
    extra = 1
    fields = ("order", "name")


class CatalogueItemInline(admin.TabularInline):
    model = CatalogueItem
    extra = 1
    fields = ("order", "category", "title", "price", "offer_price", "in_stock", "image", "image_url")

@admin.register(BusinessPage)
class BusinessPageAdmin(admin.ModelAdmin):
    list_display = (
        "card_serial",
        "business_name",
        "slug",
        "city",
        "is_active",
        "valid_until",
        "total_taps",
        "open_page_link",
    )
    list_filter = ("is_active", "category", "theme_preset", "city")
    search_fields = ("business_name", "slug", "card_serial", "whatsapp_number")
    prepopulated_fields = {"slug": ("business_name",)}
    readonly_fields = ("total_taps", "created_at")
    inlines = [CustomLinkInline, CatalogueCategoryInline, CatalogueItemInline]

    def open_page_link(self, obj):
        url = reverse("business_page", kwargs={"slug": obj.slug})
        return format_html('<a href="{}" target="_blank">View ↗</a>', url)

    open_page_link.short_description = "Live Card"


@admin.register(TapLog)
class TapLogAdmin(admin.ModelAdmin):
    list_display = ("business", "source", "device_type", "timestamp")
    list_filter = ("source", "device_type", "timestamp")
    search_fields = ("business__business_name", "business__slug", "business__card_serial")
    readonly_fields = ("business", "source", "device_type", "timestamp")

    def has_add_permission(self, request):
        return False