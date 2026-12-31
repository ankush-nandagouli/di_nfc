from django.db import models
from django.utils import timezone
from django.utils.text import slugify
from cloudinary.models import CloudinaryField


class BusinessPage(models.Model):
    THEME_CHOICES = [
        ("light", "Clean Light"),
        ("dark", "Obsidian Dark"),
        ("royal", "Royal Indigo"),
        ("emerald", "Emerald Fresh"),
    ]

    CATEGORY_CHOICES = [
        ("Retail", "Retail & Store"),
        ("Cafe", "Cafe & Restaurant"),
        ("Clinic", "Clinic & Healthcare"),
        ("Coaching", "Coaching & Education"),
        ("Salon", "Salon & Wellness"),
        ("Service", "Professional Service"),
        ("Other", "Other"),
    ]

    # Identity & Routing
    slug = models.SlugField(max_length=60, unique=True, db_index=True, blank=True)
    card_serial = models.CharField(
        max_length=32, unique=True, help_text="Internal inventory ID, e.g., DI-NFC-001"
    )
    business_name = models.CharField(max_length=120)
    category = models.CharField(max_length=40, choices=CATEGORY_CHOICES, default="Retail")
    tagline = models.CharField(max_length=160, blank=True)
    address = models.TextField(blank=True)
    city = models.CharField(max_length=60, default="Waraseoni")

    # Cloud Media (Direct Cloudinary upload + optional URL fallback)
    logo = CloudinaryField(
        "Logo",
        folder="dakshyam_nfc/logos",
        blank=True,
        null=True,
        help_text="Upload square business logo directly to Cloudinary",
    )
    logo_url = models.URLField(
        max_length=500, blank=True, help_text="Optional external URL fallback if no logo is uploaded"
    )

    banner = CloudinaryField(
        "Cover Banner",
        folder="dakshyam_nfc/banners",
        blank=True,
        null=True,
        help_text="Upload cover banner directly to Cloudinary",
    )
    banner_url = models.URLField(
        max_length=500, blank=True, help_text="Optional external URL fallback if no banner is uploaded"
    )

    # Styling
    theme_preset = models.CharField(max_length=16, choices=THEME_CHOICES, default="light")
    accent_color = models.CharField(
        max_length=7, default="#f59e0b", help_text="Hex color, e.g., #f59e0b"
    )

    # One-Tap Action Fields
    whatsapp_number = models.CharField(
        max_length=15, help_text="Include 91 prefix, no spaces or +, e.g., 919876543210"
    )
    phone_number = models.CharField(max_length=15, help_text="e.g., +919876543210")
    google_review_url = models.URLField(max_length=500, blank=True)
    google_maps_url = models.URLField(max_length=500, blank=True)
    instagram_url = models.URLField(max_length=500, blank=True)
    website_url = models.URLField(max_length=500, blank=True)

    # Subscription & Analytics
    is_active = models.BooleanField(default=True)
    valid_until = models.DateField()
    total_taps = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Business Page"
        verbose_name_plural = "Business Pages"

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.business_name)[:52] or "business"
            slug = base_slug
            counter = 2
            while BusinessPage.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                suffix = f"-{counter}"
                slug = f"{base_slug[:60 - len(suffix)]}{suffix}"
                counter += 1
            self.slug = slug
        super().save(*args, **kwargs)

    @property
    def resolved_logo_url(self):
        if self.logo:
            return self.logo.url
        return self.logo_url or ""

    @property
    def resolved_banner_url(self):
        if self.banner:
            return self.banner.url
        return self.banner_url or ""

    @property
    def is_expired(self):
        return (not self.is_active) or (self.valid_until < timezone.localdate())

    @property
    def clean_whatsapp(self):
        return "".join(ch for ch in self.whatsapp_number if ch.isdigit())

    def __str__(self):
        return f"{self.business_name} ({self.card_serial})"


class CatalogueCategory(models.Model):
    business = models.ForeignKey(
        BusinessPage, on_delete=models.CASCADE, related_name="categories"
    )
    name = models.CharField(max_length=60)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Catalogue Category"
        verbose_name_plural = "Catalogue Categories"

    def __str__(self):
        return f"{self.business.business_name} — {self.name}"


class CatalogueItem(models.Model):
    business = models.ForeignKey(
        BusinessPage, on_delete=models.CASCADE, related_name="catalogue_items"
    )
    category = models.ForeignKey(
        CatalogueCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="items",
    )
    title = models.CharField(max_length=100)
    description = models.CharField(max_length=220, blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2, help_text="Price in ₹")
    offer_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Optional discounted price in ₹",
    )
    image = CloudinaryField(
        "Product Image",
        folder="dakshyam_nfc/catalogue",
        blank=True,
        null=True,
        help_text="Upload product/service photo directly to Cloudinary",
    )
    image_url = models.URLField(
        max_length=500, blank=True, help_text="Optional external URL fallback"
    )
    in_stock = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Catalogue Item"
        verbose_name_plural = "Catalogue Items"

    @property
    def resolved_image_url(self):
        if self.image:
            return self.image.url
        return self.image_url or ""

    @property
    def display_price(self):
        val = self.offer_price if self.offer_price is not None else self.price
        return f"{val:.0f}" if val == int(val) else f"{val:.2f}"

    def __str__(self):
        return f"{self.title} (₹{self.display_price})"


class CustomLink(models.Model):
    ICON_CHOICES = [
        ("link", "Website / Link"),
        ("instagram", "Instagram"),
        ("youtube", "YouTube"),
        ("facebook", "Facebook"),
        ("file-text", "PDF Brochure / Menu"),
        ("indian-rupee", "UPI / Payment Link"),
        ("map-pin", "Location / Maps"),
        ("star", "Review / Rating"),
        ("phone", "Contact / Call"),
        ("shopping-bag", "Online Store"),
        ("message-circle", "WhatsApp Group / Channel"),
    ]

    business = models.ForeignKey(
        BusinessPage, on_delete=models.CASCADE, related_name="custom_links"
    )
    title = models.CharField(max_length=80)
    subtitle = models.CharField(max_length=120, blank=True)
    url = models.URLField(max_length=500)
    icon = models.CharField(max_length=24, choices=ICON_CHOICES, default="link")
    is_featured = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)
    clicks = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-is_featured", "order", "id"]
        verbose_name = "Custom Link"
        verbose_name_plural = "Custom Links"

    def __str__(self):
        return f"{self.title} ({self.business.slug})"


class TapLog(models.Model):
    SOURCE_CHOICES = [
        ("nfc", "NFC Tap"),
        ("qr", "QR Scan"),
        ("direct", "Direct Link"),
    ]

    business = models.ForeignKey(
        BusinessPage, on_delete=models.CASCADE, related_name="tap_logs"
    )
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)
    source = models.CharField(max_length=10, choices=SOURCE_CHOICES, default="direct")
    device_type = models.CharField(max_length=40, default="Unknown")

    class Meta:
        ordering = ["-timestamp"]
        verbose_name = "Tap Log"
        verbose_name_plural = "Tap Logs"

    def __str__(self):
        return f"{self.business.slug} [{self.source}] @ {self.timestamp:%Y-%m-%d %H:%M}"

class CatalogueItem(models.Model):
    business = models.ForeignKey(
        BusinessPage, on_delete=models.CASCADE, related_name="catalogue_items"
    )
    category = models.ForeignKey(
        CatalogueCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="items",
    )
    title = models.CharField(max_length=100)
    description = models.CharField(max_length=220, blank=True)
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Optional price in ₹ (leave blank for showcase items like florist works)",
    )
    offer_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Optional discounted price in ₹",
    )
    image = CloudinaryField(
        "Product Image",
        folder="dakshyam_nfc/catalogue",
        blank=True,
        null=True,
    )
    image_url = models.URLField(max_length=500, blank=True)
    in_stock = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    @property
    def resolved_image_url(self):
        return self.image.url if self.image else (self.image_url or "")

    @property
    def display_price(self):
        if self.offer_price is not None:
            return f"{self.offer_price:.0f}" if self.offer_price == int(self.offer_price) else f"{self.offer_price:.2f}"
        if self.price is not None:
            return f"{self.price:.0f}" if self.price == int(self.price) else f"{self.price:.2f}"
        return ""

    def __str__(self):
        return f"{self.title} ({self.display_price or 'Showcase'})"