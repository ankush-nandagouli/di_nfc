import json
from urllib.parse import quote
from django.conf import settings
from django.contrib.admin.views.decorators import staff_member_required
from django.db.models import F
from django.http import HttpResponse, HttpResponseRedirect
from django.shortcuts import get_object_or_404, render
from .models import BusinessPage, CustomLink, TapLog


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