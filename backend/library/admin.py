from django import forms
from django.contrib import admin, messages
from django.db.models import Count, Q
from django.http import HttpResponseRedirect
from django.urls import reverse
from django.utils.html import format_html
from simple_history.admin import SimpleHistoryAdmin

from .models import (
    Block, Book, BookFile, Correction, GlossaryTerm, Page, PageStatus, Person, Section, Translation, TranslationJob,
    Work,
)

admin.site.site_header = "Islamic Banking Rebuttal — Admin"
admin.site.site_title = "IBR Admin"
admin.site.index_title = "Content management"

RTL = {"dir": "rtl", "class": "rtl-text"}


class RTLMediaMixin:
    class Media:
        css = {"all": ["library/admin-rtl.css"]}


@admin.register(Person)
class PersonAdmin(RTLMediaMixin, SimpleHistoryAdmin):
    list_display = ("name_ur", "name_en", "honorific_prefix_ur", "honorific_suffix_ur")
    search_fields = ("name_ur", "name_en")
    prepopulated_fields = {"slug": ("name_en",)}


@admin.register(Work)
class WorkAdmin(RTLMediaMixin, SimpleHistoryAdmin):
    list_display = ("title_ur", "title_en", "author")
    search_fields = ("title_ur", "title_en")


class BookFileInline(admin.TabularInline):
    model = BookFile
    extra = 0
    fields = ("lang", "kind", "url", "size_bytes", "published", "order")


@admin.register(Book)
class BookAdmin(RTLMediaMixin, SimpleHistoryAdmin):
    list_display = ("title_ur", "slug", "status", "proofreading", "section_count", "open_desk")
    list_editable = ("status",)
    inlines = [BookFileInline]

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(
            n_pages=Count("pages", distinct=True),
            n_verified=Count("pages", filter=Q(pages__status=PageStatus.VERIFIED), distinct=True),
            n_sections=Count("sections", distinct=True),
        )

    @admin.display(description="Verified pages")
    def proofreading(self, obj):
        pct = round(100 * obj.n_verified / obj.n_pages) if obj.n_pages else 0
        return format_html('{} / {} <progress max="100" value="{}"></progress>', obj.n_verified, obj.n_pages, pct)

    @admin.display(description="Sections")
    def section_count(self, obj):
        return obj.n_sections

    @admin.display(description="Proofread")
    def open_desk(self, obj):
        page = obj.pages.exclude(status=PageStatus.VERIFIED).order_by("number").first()
        if not page:
            return "✓ all verified"
        url = reverse("admin:library_page_change", args=[page.pk])
        return format_html('<a class="button" href="{}">Continue at p.{}</a>', url, page.number)


class PageForm(forms.ModelForm):
    class Meta:
        model = Page
        fields = ("text", "printed_number", "notes", "status")
        widgets = {
            "text": forms.Textarea(attrs={**RTL, "rows": 32}),
            "notes": forms.Textarea(attrs={**RTL, "rows": 3}),
        }


@admin.register(Page)
class PageAdmin(RTLMediaMixin, SimpleHistoryAdmin):
    """The proofreading desk: scan beside the editable transcription."""

    form = PageForm
    change_form_template = "admin/library/page/proofread.html"
    list_display = ("number", "printed_number", "book", "status", "doubts", "verified_by", "verified_at")
    list_filter = ("book", "status")
    list_select_related = ("book", "verified_by")
    search_fields = ("text",)
    ordering = ("book", "number")
    actions = ["mark_verified"]

    @admin.display(description="[?]")
    def doubts(self, obj):
        n = obj.doubt_count
        return format_html('<b style="color:#b45309">{}</b>', n) if n else "—"

    @admin.action(description="Mark selected pages as verified")
    def mark_verified(self, request, queryset):
        for page in queryset:
            page.mark_verified(request.user)
            page.save()
        self.message_user(request, f"{queryset.count()} pages marked verified.")

    def _neighbours(self, page):
        qs = Page.objects.filter(book=page.book)
        prev_page = qs.filter(number__lt=page.number).order_by("-number").first()
        next_page = qs.filter(number__gt=page.number).order_by("number").first()
        return prev_page, next_page

    def change_view(self, request, object_id, form_url="", extra_context=None):
        page = self.get_object(request, object_id)
        extra_context = extra_context or {}
        if page:
            prev_page, next_page = self._neighbours(page)
            extra_context.update(
                scan_url=reverse("scan", args=[page.book.slug, page.number]),
                prev_url=reverse("admin:library_page_change", args=[prev_page.pk]) if prev_page else "",
                next_url=reverse("admin:library_page_change", args=[next_page.pk]) if next_page else "",
                page_obj=page,
                total_pages=page.book.pages.count(),
            )
        return super().change_view(request, object_id, form_url, extra_context)

    def save_model(self, request, obj, form, change):
        if "_verify_next" in request.POST:
            obj.mark_verified(request.user)
        elif "status" in form.changed_data and obj.status == PageStatus.VERIFIED:
            obj.mark_verified(request.user)
        super().save_model(request, obj, form, change)

    def response_change(self, request, obj):
        if "_verify_next" in request.POST or "_save_next" in request.POST:
            _, next_page = self._neighbours(obj)
            if next_page:
                messages.success(request, f"p.{obj.number} saved{' and verified' if '_verify_next' in request.POST else ''}.")
                return HttpResponseRedirect(reverse("admin:library_page_change", args=[next_page.pk]))
        return super().response_change(request, obj)


class BlockInlineForm(forms.ModelForm):
    class Meta:
        model = Block
        fields = ("order", "role", "text_ur", "cite_ref", "speaker", "work")
        widgets = {
            "text_ur": forms.Textarea(attrs={**RTL, "rows": 4, "cols": 80}),
            "cite_ref": forms.TextInput(attrs={**RTL, "size": 30}),
        }


class BlockInline(admin.StackedInline):
    model = Block
    form = BlockInlineForm
    extra = 0
    ordering = ("order",)
    show_change_link = True


class SectionTranslationInline(admin.TabularInline):
    model = Translation
    fk_name = "section"
    fields = ("lang", "text", "status")
    extra = 0


@admin.register(Section)
class SectionAdmin(RTLMediaMixin, SimpleHistoryAdmin):
    list_display = ("order", "title_ur", "kind", "book", "status", "pages", "block_count")
    list_display_links = ("title_ur",)
    list_editable = ("kind", "status")
    list_filter = ("book", "kind", "status")
    list_select_related = ("book",)
    search_fields = ("title_ur", "question_ur")
    ordering = ("book", "order")
    inlines = [BlockInline, SectionTranslationInline]
    actions = ["publish", "unpublish"]
    formfield_overrides = {}

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(n_blocks=Count("blocks"))

    @admin.display(description="Pages")
    def pages(self, obj):
        return f"{obj.page_from}–{obj.page_to}" if obj.page_from else "—"

    @admin.display(description="Blocks", ordering="n_blocks")
    def block_count(self, obj):
        return obj.n_blocks

    @admin.action(description="Publish selected sections")
    def publish(self, request, queryset):
        n = queryset.update(status="published")
        self.message_user(request, f"{n} sections published.")

    @admin.action(description="Move selected sections back to draft")
    def unpublish(self, request, queryset):
        n = queryset.update(status="draft")
        self.message_user(request, f"{n} sections moved to draft.")


class BlockTranslationInline(admin.StackedInline):
    model = Translation
    fk_name = "block"
    fields = ("lang", "text", "status", "model", "reviewer")
    readonly_fields = ("model",)
    extra = 0


@admin.register(Block)
class BlockAdmin(RTLMediaMixin, SimpleHistoryAdmin):
    list_display = ("short_text", "role", "section", "page_from")
    list_filter = ("role", "section__book")
    list_select_related = ("section",)
    search_fields = ("search_text", "cite_ref")
    inlines = [BlockTranslationInline]
    raw_id_fields = ("section",)

    @admin.display(description="Text")
    def short_text(self, obj):
        return format_html('<span dir="rtl" class="rtl-text">{}</span>', obj.text_ur[:90])

    def get_search_results(self, request, queryset, search_term):
        from .text import normalize_for_search
        return super().get_search_results(request, queryset, normalize_for_search(search_term))


class StaleFilter(admin.SimpleListFilter):
    title = "stale (Urdu changed after translating)"
    parameter_name = "stale"

    def lookups(self, request, model_admin):
        return [("yes", "Stale"), ("no", "Up to date")]

    def queryset(self, request, queryset):
        if self.value() is None:
            return queryset
        stale_ids = [t.pk for t in queryset.select_related("block") if t.is_stale]
        return queryset.filter(pk__in=stale_ids) if self.value() == "yes" else queryset.exclude(pk__in=stale_ids)


class TranslationForm(forms.ModelForm):
    class Meta:
        model = Translation
        fields = ("text", "status")
        widgets = {"text": forms.Textarea(attrs={"rows": 10, "style": "width:100%;font-size:15px;line-height:1.7"})}


@admin.register(Translation)
class TranslationAdmin(RTLMediaMixin, SimpleHistoryAdmin):
    """Review desk for translations: original (read-only) beside the editable translation."""

    form = TranslationForm
    list_display = ("original_short", "text_short", "lang", "status", "stale", "book", "updated_at")
    list_filter = ("lang", "status", StaleFilter, "block__section__book", "section__book")
    list_select_related = ("block__section__book", "section__book")
    search_fields = ("text", "block__search_text", "section__title_ur")
    readonly_fields = ("original", "where", "model", "reviewer", "updated_at")
    fields = ("where", "original", "text", "status", "model", "reviewer", "updated_at")
    actions = ["mark_reviewed", "approve"]

    @admin.display(description="Book")
    def book(self, obj):
        sec = obj.block.section if obj.block_id else obj.section
        return sec.book.slug

    @admin.display(description="Original")
    def original_short(self, obj):
        text = obj.block.text_ur if obj.block_id else obj.section.title_ur
        return format_html('<span dir="rtl" class="rtl-text">{}</span>', text[:80])

    @admin.display(description="Translation")
    def text_short(self, obj):
        return obj.text[:100]

    @admin.display(description="Original (Urdu)")
    def original(self, obj):
        if obj.block_id:
            b = obj.block
            ref = format_html('<div class="cite">{}</div>', b.cite_ref) if b.cite_ref else ""
            return format_html('<div dir="rtl" class="rtl-text" style="max-width:60rem">{}</div>{}', b.text_ur, ref)
        return format_html('<div dir="rtl" class="rtl-text">{}</div>', obj.section.title_ur)

    @admin.display(description="Where")
    def where(self, obj):
        sec = obj.block.section if obj.block_id else obj.section
        url = reverse("admin:library_section_change", args=[sec.pk])
        kind = f"block ({obj.block.get_role_display()})" if obj.block_id else "section title"
        return format_html('{} · <a href="{}">{}</a> · {}', sec.book.slug, url, sec.title_ur, kind)

    @admin.display(boolean=True, description="Stale")
    def stale(self, obj):
        return obj.is_stale

    def save_model(self, request, obj, form, change):
        if "status" in form.changed_data and obj.status != "machine":
            obj.reviewer = request.user
        if obj.block_id and obj.status != "machine":
            obj.source_hash = obj.block.source_hash  # a person checked it against the current Urdu
        super().save_model(request, obj, form, change)

    def _set_status(self, request, queryset, status):
        for t in queryset.select_related("block"):
            t.status, t.reviewer = status, request.user
            if t.block_id:
                t.source_hash = t.block.source_hash
            t.save()
        self.message_user(request, f"{queryset.count()} translations marked {status}.")

    @admin.action(description="Mark selected as reviewed")
    def mark_reviewed(self, request, queryset):
        self._set_status(request, queryset, "reviewed")

    @admin.action(description="Approve selected (shown without the AI label)")
    def approve(self, request, queryset):
        self._set_status(request, queryset, "approved")


@admin.register(TranslationJob)
class TranslationJobAdmin(admin.ModelAdmin):
    list_display = ("created_at", "book", "lang", "mode", "state", "batch_id", "summary")
    list_filter = ("state", "mode", "lang")
    readonly_fields = [f.name for f in TranslationJob._meta.fields]

    def has_add_permission(self, request):
        return False


@admin.register(GlossaryTerm)
class GlossaryTermAdmin(RTLMediaMixin, admin.ModelAdmin):
    list_display = ("term_ur", "lang", "rendering")
    list_filter = ("lang",)
    search_fields = ("term_ur", "rendering")


@admin.register(Correction)
class CorrectionAdmin(RTLMediaMixin, admin.ModelAdmin):
    list_display = ("message", "section", "state", "created_at")
    list_filter = ("state",)
    raw_id_fields = ("block", "section")
