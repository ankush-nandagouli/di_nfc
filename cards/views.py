import json
from urllib.parse import quote
from django.conf import settings
from django.contrib.admin.views.decorators import staff_member_required
from django.db.models import F
from django.http import HttpResponse, HttpResponseRedirect
from django.shortcuts import get_object_or_404, render
from .models import BusinessPage, CustomLink, TapLog
from datetime import date, timedelta
from django.shortcuts import redirect
from django.views.decorators.http import require_POST
from .models import CatalogueCategory, CatalogueItem
from django.db.models import Q, Sum
def _detect_device(user_agent: str) -> str:
    ua = (user_agent or "").lower()
    if "iphone" in ua:
        return "iPhone"
    if "ipad" in ua:
        return "iPad"
    if "android" in ua:
        return "Android"
    if "macintosh" in ua or "windows" in ua or "linux" in ua:
        return "Desktop"
    return "Other"


def platform_landing(request):
    """Minimal branded landing page for tap.dakshyaminnovations.in"""
    return HttpResponse(
        """
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Dakshyam Innovations — Smart NFC & QR Cards</title>
            <script src="https://cdn.tailwindcss.com"></script>
        </head>
        <body class="bg-slate-950 text-white min-h-screen flex items-center justify-center p-6">
            <div class="max-w-md w-full text-center space-y-6">
                <div class="inline-flex items-center px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold tracking-wider uppercase">
                    Smart NFC &amp; QR Platform
                </div>
                <h1 class="text-3xl font-bold tracking-tight">Dakshyam Innovations</h1>
                <p class="text-slate-400 text-sm leading-relaxed">
                    Tap any Dakshyam Smart NFC Card or scan a QR standee to open a business's instant digital profile, catalogue, and one-tap actions.
                </p>
                <div class="flex flex-col gap-3 pt-2">
                    <a href="https://dakshyaminnovations.in" class="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition">
                        Visit Dakshyam Innovations
                    </a>
                    <a href="/manage/write-nfc/" class="w-full py-3 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 text-sm font-medium transition">
                        Staff NFC Writer →
                    </a>
                </div>
            </div>
        </body>
        </html>
        """,
        content_type="text/html",
    )


def business_card_view(request, slug):
    business = get_object_or_404(BusinessPage, slug=slug)

    # Track source strictly via ultra-short query param (?s=n or ?s=q)
    raw_source = request.GET.get("s", "").lower()
    source = {"n": "nfc", "q": "qr"}.get(raw_source, "direct")

    # Log tap & atomically increment counter (skip expired pages)
    if not business.is_expired:
        BusinessPage.objects.filter(pk=business.pk).update(total_taps=F("total_taps") + 1)
        TapLog.objects.create(
            business=business,
            source=source,
            device_type=_detect_device(request.META.get("HTTP_USER_AGENT", "")),
        )

    links = business.custom_links.all()
    categories = business.categories.all()
    items = business.catalogue_items.select_related("category").all()

    support_wa = getattr(settings, "DAKSHYAM_SUPPORT_WHATSAPP", "919876543210")
    renewal_msg = quote(
        f"Hi Dakshyam Innovations, I want to renew my NFC Card ({business.card_serial} - {business.business_name})."
    )
    renewal_url = f"https://wa.me/{support_wa}?text={renewal_msg}"

    # Pre-built WhatsApp message links for each catalogue item
    catalogue_data = []
    for item in items:
        msg = quote(
            f"Hi {business.business_name}, I am interested in {item.title} (₹{item.display_price})."
        )
        catalogue_data.append(
            {
                "item": item,
                "wa_url": f"https://wa.me/{business.clean_whatsapp}?text={msg}",
            }
        )

    context = {
        "business": business,
        "links": links,
        "categories": categories,
        "catalogue_data": catalogue_data,
        "renewal_url": renewal_url,
    }
    return render(request, "cards/business_page.html", context)


def track_link_click(request, link_id):
    link = get_object_or_404(CustomLink, pk=link_id)
    CustomLink.objects.filter(pk=link.pk).update(clicks=F("clicks") + 1)
    return HttpResponseRedirect(link.url)


def download_vcard(request, slug):
    business = get_object_or_404(BusinessPage, slug=slug)
    lines = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        f"FN:{business.business_name}",
        f"ORG:{business.business_name}",
        f"TEL;TYPE=CELL,VOICE:{business.phone_number}",
    ]
    if business.address or business.city:
        addr = f"{business.address} {business.city}".strip().replace("\n", " ")
        lines.append(f"ADR;TYPE=WORK:;;{addr};;;;")
    if business.website_url:
        lines.append(f"URL:{business.website_url}")
    else:
        base = getattr(settings, "SITE_BASE_URL", "https://tap.dakshyaminnovations.in")
        lines.append(f"URL:{base}/{business.slug}/")
    if business.tagline:
        lines.append(f"NOTE:{business.tagline}")
    lines.append("END:VCARD")

    response = HttpResponse("\r\n".join(lines), content_type="text/vcard; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{business.slug}.vcf"'
    return response


@staff_member_required
def nfc_writer_view(request):
    # Automatically uses the live domain (e.g., https://tap.dakshyaminnovations.in
    # or https://your-project.vercel.app) instead of hardcoding 127.0.0.1
    base_url = f"{request.scheme}://{request.get_host()}".rstrip("/")

    businesses = BusinessPage.objects.all().order_by("business_name")
    business_list = [
        {
            "id": b.id,
            "serial": b.card_serial,
            "name": b.business_name,
            "slug": b.slug,
            "city": b.city,
            "nfc_url": f"{base_url}/{b.slug}/?s=n",
            "qr_url": f"{base_url}/{b.slug}/?s=q",
        }
        for b in businesses
    ]
    return render(
        request,
        "cards/nfc_writer.html",
        {
            "businesses_json": json.dumps(business_list),
            "base_url": base_url,
        },
    )
    base_url = getattr(settings, "SITE_BASE_URL", "https://tap.dakshyaminnovations.in").rstrip("/")
    businesses = BusinessPage.objects.all().order_by("business_name")
    business_list = [
        {
            "id": b.id,
            "serial": b.card_serial,
            "name": b.business_name,
            "slug": b.slug,
            "city": b.city,
            "nfc_url": f"{base_url}/{b.slug}/?s=n",
            "qr_url": f"{base_url}/{b.slug}/?s=q",
        }
        for b in businesses
    ]
    return render(
        request,
        "cards/nfc_writer.html",
        {
            "businesses_json": json.dumps(business_list),
            "base_url": base_url,
        },
    )

@staff_member_required
def business_create_view(request):
    """Create a new business card and jump straight into the HTMX Studio."""
    if request.method == "POST":
        count = BusinessPage.objects.count() + 1
        business = BusinessPage.objects.create(
            card_serial=request.POST.get("card_serial") or f"DI-NFC-{count:03d}",
            business_name=request.POST.get("business_name", "New Business").strip(),
            category=request.POST.get("category", "Retail"),
            tagline=request.POST.get("tagline", "").strip(),
            city=request.POST.get("city", "Waraseoni").strip(),
            whatsapp_number=request.POST.get("whatsapp_number", "").strip(),
            phone_number=request.POST.get("phone_number", "").strip(),
            accent_color=request.POST.get("accent_color", "#f59e0b"),
            theme_preset=request.POST.get("theme_preset", "light"),
            valid_until=request.POST.get("valid_until") or (date.today() + timedelta(days=365)),
        )
        if request.FILES.get("logo"):
            business.logo = request.FILES["logo"]
        if request.FILES.get("banner"):
            business.banner = request.FILES["banner"]
        business.save()
        return redirect("business_studio", slug=business.slug)

    default_serial = f"DI-NFC-{BusinessPage.objects.count() + 1:03d}"
    default_valid = (date.today() + timedelta(days=365)).isoformat()
    return render(
        request,
        "cards/business_create.html",
        {"default_serial": default_serial, "default_valid": default_valid},
    )


@staff_member_required
def business_studio_view(request, slug):
    business = get_object_or_404(BusinessPage, slug=slug)
    return render(
        request,
        "cards/business_studio.html",
        {
            "business": business,
            "links": business.custom_links.all(),
            "categories": business.categories.all(),
            "items": business.catalogue_items.select_related("category").all(),
        },
    )


@staff_member_required
@require_POST
def hx_update_business(request, slug):
    business = get_object_or_404(BusinessPage, slug=slug)
    for field in [
        "business_name", "category", "tagline", "address", "city",
        "whatsapp_number", "phone_number", "google_review_url",
        "google_maps_url", "instagram_url", "website_url",
        "theme_preset", "accent_color",
    ]:
        if field in request.POST:
            setattr(business, field, request.POST.get(field, "").strip())

    if request.FILES.get("logo"):
        business.logo = request.FILES["logo"]
    if request.FILES.get("banner"):
        business.banner = request.FILES["banner"]
    business.save()

    return render(
        request,
        "cards/partials/live_preview.html",
        {
            "business": business,
            "links": business.custom_links.all(),
            "items": business.catalogue_items.select_related("category").all(),
        },
    )


@staff_member_required
def hx_live_preview(request, slug):
    business = get_object_or_404(BusinessPage, slug=slug)
    return render(
        request,
        "cards/partials/live_preview.html",
        {
            "business": business,
            "links": business.custom_links.all(),
            "items": business.catalogue_items.select_related("category").all(),
        },
    )


@staff_member_required
@require_POST
def hx_add_link(request, slug):
    business = get_object_or_404(BusinessPage, slug=slug)
    title = request.POST.get("title", "").strip()
    url = request.POST.get("url", "").strip()
    if title and url:
        CustomLink.objects.create(
            business=business,
            title=title,
            subtitle=request.POST.get("subtitle", "").strip(),
            url=url,
            icon=request.POST.get("icon", "link"),
            is_featured=request.POST.get("is_featured") == "on",
        )
    response = render(
        request,
        "cards/partials/links_list.html",
        {"business": business, "links": business.custom_links.all()},
    )
    response["HX-Trigger"] = "refreshPreview"
    return response


@staff_member_required
@require_POST
def hx_delete_link(request, link_id):
    link = get_object_or_404(CustomLink, pk=link_id)
    business = link.business
    link.delete()
    response = render(
        request,
        "cards/partials/links_list.html",
        {"business": business, "links": business.custom_links.all()},
    )
    response["HX-Trigger"] = "refreshPreview"
    return response


@staff_member_required
@require_POST
def hx_add_catalogue_item(request, slug):
    business = get_object_or_404(BusinessPage, slug=slug)
    title = request.POST.get("title", "").strip()
    cat_name = request.POST.get("category_name", "").strip()
    category = None
    if cat_name:
        category, _ = CatalogueCategory.objects.get_or_create(
            business=business, name=cat_name
        )

    raw_price = request.POST.get("price", "").strip()
    raw_offer = request.POST.get("offer_price", "").strip()

    if title:
        CatalogueItem.objects.create(
            business=business,
            category=category,
            title=title,
            description=request.POST.get("description", "").strip(),
            price=raw_price if raw_price else None,
            offer_price=raw_offer if raw_offer else None,
            image=request.FILES.get("image"),
            image_url=request.POST.get("image_url", "").strip(),
            in_stock=True,
        )

    response = render(
        request,
        "cards/partials/catalogue_list.html",
        {
            "business": business,
            "items": business.catalogue_items.select_related("category").all(),
        },
    )
    response["HX-Trigger"] = "refreshPreview"
    return response


@staff_member_required
@require_POST
def hx_delete_catalogue_item(request, item_id):
    item = get_object_or_404(CatalogueItem, pk=item_id)
    business = item.business
    item.delete()
    response = render(
        request,
        "cards/partials/catalogue_list.html",
        {
            "business": business,
            "items": business.catalogue_items.select_related("category").all(),
        },
    )
    response["HX-Trigger"] = "refreshPreview"
    return response

def _filtered_businesses(request):
    """Shared helper for dashboard initial load and HTMX live search."""
    q = request.GET.get("q", "").strip()
    category = request.GET.get("category", "").strip()
    status = request.GET.get("status", "").strip()

    qs = BusinessPage.objects.all().order_by("-created_at")

    if q:
        qs = qs.filter(
            Q(business_name__icontains=q)
            | Q(slug__icontains=q)
            | Q(card_serial__icontains=q)
            | Q(city__icontains=q)
        )
    if category:
        qs = qs.filter(category=category)
    if status == "active":
        qs = qs.filter(is_active=True, valid_until__gte=date.today())
    elif status == "expired":
        qs = qs.filter(Q(is_active=False) | Q(valid_until__lt=date.today()))

    return qs


@staff_member_required
def staff_dashboard_view(request):
    all_cards = BusinessPage.objects.all()
    total_cards = all_cards.count()
    active_cards = all_cards.filter(is_active=True, valid_until__gte=date.today()).count()
    total_taps = all_cards.aggregate(total=Sum("total_taps"))["total"] or 0

    return render(
        request,
        "cards/staff_dashboard.html",
        {
            "businesses": _filtered_businesses(request),
            "total_cards": total_cards,
            "active_cards": active_cards,
            "expired_cards": total_cards - active_cards,
            "total_taps": total_taps,
            "categories": BusinessPage.CATEGORY_CHOICES,
        },
    )


@staff_member_required
def hx_dashboard_cards(request):
    """HTMX partial returning only the filtered card grid."""
    return render(
        request,
        "cards/partials/dashboard_cards.html",
        {"businesses": _filtered_businesses(request)},
    )