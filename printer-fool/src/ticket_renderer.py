"""
Ticket Renderer for Thermal Printer

Renders template-based tickets to thermal printer output.
Integrates the template system with the ZJ8360Printer.
"""

from typing import Dict, Any, List, Optional
from .template_system import TicketTemplate
from .qrcode_generator import QRCodeGenerator
from dataclasses import dataclass
from io import BytesIO
import logging
import time
import unicodedata
import base64
import urllib.request
from PIL import Image

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
#  Unicode → ASCII replacement table for thermal printers
# ---------------------------------------------------------------------------

_PRINTER_SAFE_REPLACEMENTS = {
    "€": "$",
    "©": "(c)",
    "®": "(R)",
    "™": "(TM)",
    "•": "*",
    "–": "-",
    "—": "--",
    "…": "...",
    "\u2018": "'",
    "\u2019": "'",
    "\u201c": '"',
    "\u201d": '"',
}


def make_printer_safe(text: str) -> str:
    """
    Convertir les caractères Unicode spéciaux en équivalents sûrs pour
    l'imprimante thermique (page de code CP850).

    Stratégie :
    1. Substitutions connues (€ → $, guillemets typographiques, etc.)
    2. Les caractères présents en CP850 sont conservés tels quels
       (couvre tous les accents d'Europe occidentale : é è à â ç ù û …)
    3. Les caractères hors CP850 sont décomposés via NFKD (accent séparé
       du caractère de base) puis le caractère de base est conservé.
    4. Tout ce qui reste hors CP850 est remplacé par '?'.
    """
    if not isinstance(text, str):
        return str(text)

    # Étape 1 — substitutions connues
    for src, dst in _PRINTER_SAFE_REPLACEMENTS.items():
        text = text.replace(src, dst)

    # Étapes 2-4 — vérification caractère par caractère
    result: list[str] = []
    for char in text:
        # Caractères de contrôle courants : toujours garder
        if char in ("\n", "\r", "\t"):
            result.append(char)
            continue
        try:
            char.encode("cp850")
            result.append(char)            # ← déjà dans CP850 (inclut é è à â ç ù û ü ô …)
        except (UnicodeEncodeError, LookupError):
            # Décomposition NFKD : é → e + ́  (combining acute)
            normalized = unicodedata.normalize("NFKD", char)
            stripped = "".join(
                c for c in normalized if not unicodedata.combining(c)
            )
            try:
                stripped.encode("cp850")
                result.append(stripped if stripped else "?")
            except (UnicodeEncodeError, LookupError):
                result.append("?")

    return "".join(result)


# ---------------------------------------------------------------------------
#  Image loading & ESC/POS conversion
# ---------------------------------------------------------------------------

class ImageLoader:
    """
    Charge des images depuis différentes sources et les convertit pour
    l'impression thermique ESC/POS ou pour la prévisualisation ASCII.

    Sources acceptées :
    - ``source_type="path"``   — chemin local (absolu ou relatif au CWD)
    - ``source_type="url"``    — URL HTTP/HTTPS
    - ``source_type="base64"`` — données PNG/JPEG encodées en base64
    """

    # Caractères ASCII utilisés pour l'art ASCII (du plus sombre au plus clair)
    _ASCII_CHARS = "@%#*+=-:. "

    @staticmethod
    def load(source: str, source_type: str = "path") -> "Optional[Image.Image]":
        """
        Charger une image depuis un chemin, une URL ou une chaîne base64.

        Returns:
            Image PIL en mode RGBA/RGB, ou None en cas d'erreur.
        """
        try:
            if source_type == "base64":
                # Supprimer le préfixe data-URI si présent
                if "," in source:
                    source = source.split(",", 1)[1]
                img_bytes = base64.b64decode(source)
                return Image.open(BytesIO(img_bytes))
            elif source_type == "url":
                req = urllib.request.Request(
                    source,
                    headers={"User-Agent": "HZTZPrinter/1.0"},
                )
                with urllib.request.urlopen(req, timeout=10) as resp:
                    return Image.open(BytesIO(resp.read()))
            else:  # path
                return Image.open(source)
        except Exception as exc:
            logger.warning("ImageLoader: impossible de charger '%s': %s", source, exc)
            return None

    @staticmethod
    def to_escpos_raster(
        img: "Image.Image",
        width_px: int = 200,
    ) -> "Optional[bytes]":
        """
        Convertir une image PIL en commande ESC/POS ``GS v 0`` (raster bitmap).

        L'image est redimensionnée proportionnellement à ``width_px``,
        convertie en 1 bit (noir/blanc) puis encodée pour le protocole
        ESC/POS.

        Format ``GS v 0`` :
          1D 76 30 00 xL xH yL yH <data>
          • xL xH : nombre d'octets par ligne  (ceil(width / 8))
          • yL yH : hauteur en points (pixels)

        Returns:
            Séquence d'octets ESC/POS ou None en cas d'erreur.
        """
        try:
            # Redimensionner en conservant le ratio
            ratio = width_px / img.width
            new_h = max(1, int(img.height * ratio))
            img = img.resize((width_px, new_h), Image.Resampling.LANCZOS)

            # Convertir en 1 bit (noir = 0, blanc = 255 en mode "1")
            img = img.convert("1")

            w, h = img.size
            width_bytes = (w + 7) // 8   # octets par ligne (arrondi supérieur)

            pixels = img.load()
            image_data = bytearray()
            for y in range(h):
                for bx in range(width_bytes):
                    byte_val = 0
                    for bit in range(8):
                        x = bx * 8 + bit
                        if x < w and pixels[x, y] == 0:   # pixel noir
                            byte_val |= 1 << (7 - bit)
                    image_data.append(byte_val)

            xL = width_bytes % 256
            xH = width_bytes // 256
            yL = h % 256
            yH = h // 256

            cmd = b"\x1d\x76\x30\x00"          # GS v 0 (mode normal)
            cmd += bytes([xL, xH, yL, yH])
            cmd += bytes(image_data)
            return cmd

        except Exception as exc:
            logger.warning("ImageLoader.to_escpos_raster: %s", exc)
            return None

    @classmethod
    def to_ascii_art(
        cls,
        img: "Image.Image",
        paper_width: int = 40,
    ) -> str:
        """
        Convertir une image en art ASCII pour la prévisualisation terminal.

        Le rapport hauteur/largeur des caractères monospace (~2:1) est
        compensé en divisant la hauteur par 2.

        Returns:
            Chaîne multi-lignes représentant l'image, ou ``"[IMAGE]"``
            en cas d'erreur.
        """
        try:
            char_width  = min(paper_width, img.width, 60)
            ratio       = char_width / img.width
            char_height = max(1, int(img.height * ratio * 0.5))

            img_r = img.resize((char_width, char_height), Image.Resampling.LANCZOS)
            img_g = img_r.convert("L")

            chars = cls._ASCII_CHARS
            pixels = img_g.load()
            lines = []
            for y in range(char_height):
                row = ""
                for x in range(char_width):
                    brightness = pixels[x, y]
                    idx = int(brightness / 255 * (len(chars) - 1))
                    row += chars[idx]
                lines.append(row)
            return "\n".join(lines)
        except Exception as exc:
            logger.warning("ImageLoader.to_ascii_art: %s", exc)
            return "[IMAGE]"

    @classmethod
    def build_escpos_from_info(
        cls,
        image_info: dict,
    ) -> "Optional[bytes]":
        """
        Construire une commande ESC/POS à partir d'un dict image_info.

        ``image_info`` doit contenir :
          ``source``, ``source_type``, ``width`` (px), ``align``

        Returns:
            Octets ESC/POS ou None.
        """
        img = cls.load(image_info["source"], image_info.get("source_type", "path"))
        if img is None:
            return None
        return cls.to_escpos_raster(img, width_px=image_info.get("width", 200))

    @classmethod
    def build_ascii_from_info(
        cls,
        image_info: dict,
        paper_width: int = 40,
    ) -> str:
        """
        Construire un art ASCII à partir d'un dict image_info.

        Returns:
            Art ASCII ou ``"[IMAGE]"``.
        """
        img = cls.load(image_info["source"], image_info.get("source_type", "path"))
        if img is None:
            return "[IMAGE]"
        return cls.to_ascii_art(img, paper_width=paper_width)


# ---------------------------------------------------------------------------
#  Configuration
# ---------------------------------------------------------------------------

@dataclass
class PrinterConfig:
    """Configuration for printer output."""

    paper_width: int = 40
    bold_titles: bool = True
    center_header: bool = True
    center_title: bool = True
    line_separator: str = "-"
    wrap_text: bool = True


# ---------------------------------------------------------------------------
#  Renderer (template → text)
# ---------------------------------------------------------------------------

class TicketRenderer:
    """
    Renders a TicketTemplate to formatted plain text that can be printed
    on a thermal printer or previewed in a terminal.
    """

    def __init__(
        self, template: TicketTemplate, config: Optional[PrinterConfig] = None
    ):
        self.template = template
        self.config = config or PrinterConfig()

    # -- public API --------------------------------------------------------

    def render_to_text(self, data: Dict[str, Any], printer_safe: bool = False) -> str:
        """
        Render ticket template to plain text.

        Args:
            data:          Ticket data dictionary.
            printer_safe:  If True, use ASCII-safe characters for QR codes
                           (matches actual printer output).  If False, use
                           Unicode block characters for terminal preview.

        Returns:
            Formatted text string.
        """
        return self._render(data, include_qr=True, printer_safe=printer_safe)

    # -- internal ----------------------------------------------------------

    def _render(
        self,
        data: Dict[str, Any],
        *,
        include_qr: bool = True,
        printer_safe: bool = False,
    ) -> str:
        """
        Core rendering logic shared by both the full-text renderer and the
        "without QR" variant used before sending a native QR command.
        """
        lines: List[str] = []
        data = {**data, "_paper_width": self.config.paper_width}
        rendered = self.template.render_full(data)
        w = self.config.paper_width

        # -- Header images (logo, bannière) --
        for img_info in rendered.get("images", []):
            if img_info.get("position") == "header":
                art = ImageLoader.build_ascii_from_info(
                    img_info, paper_width=w
                )
                lines.append("")
                for art_line in art.split("\n"):
                    lines.append(self._center(art_line) if img_info.get("align") == "center" else art_line)
                lines.append("")

        # -- Title --
        if self.config.center_title and rendered.get("title"):
            lines.append("")
            if self.config.bold_titles:
                lines.append("=" * w)
            lines.append(self._center(rendered["title"]))
            if self.config.bold_titles:
                lines.append("=" * w)

        # -- Header --
        if rendered.get("header"):
            lines.append("")
            for item in rendered["header"]:
                if item:
                    if self.config.center_header:
                        lines.append(self._center(item))
                    else:
                        lines.append(self._wrap(item))

        # -- Card rows --
        if rendered.get("card"):
            lines.append("")
            lines.append(self.config.line_separator * w)
            row_spacing = getattr(self.template, "card_row_spacing", True)
            for item in rendered["card"]:
                if item:
                    lines.append(item)
                    if row_spacing:
                        lines.append("")
            lines.append(self.config.line_separator * w)

        barcode_after = getattr(self.template, "barcode_after_details", False)

        # -- Barcode / QR section (before details) --
        if include_qr and not barcode_after and rendered.get("barcode"):
            self._append_barcode_section(lines, rendered["barcode"], printer_safe)

        # -- Details --
        if rendered.get("details"):
            lines.append("")
            for item in rendered["details"]:
                if item:
                    for line in item.split("\n"):
                        lines.append(self._wrap(line))

        # -- Images après les détails --
        for img_info in rendered.get("images", []):
            if img_info.get("position") == "after_details":
                art = ImageLoader.build_ascii_from_info(
                    img_info, paper_width=w
                )
                lines.append("")
                for art_line in art.split("\n"):
                    lines.append(self._center(art_line) if img_info.get("align") == "center" else art_line)
                lines.append("")

        # -- Barcode / QR section (after details) --
        if include_qr and barcode_after and rendered.get("barcode"):
            self._append_barcode_section(lines, rendered["barcode"], printer_safe)

        # -- Footer spacing --
        lines.append("")
        lines.append("")

        output = "\n".join(lines)
        if printer_safe:
            output = make_printer_safe(output)
        return output

    def _render_ticket_without_qr(self, data: Dict[str, Any]) -> str:
        """Render ticket text *without* the QR/barcode section.

        Used by TicketPrinter so it can send the native ESC Z QR command
        separately after the text body.
        """
        return make_printer_safe(
            self._render(data, include_qr=False, printer_safe=False)
        )

    # -- barcode helper ----------------------------------------------------

    def _append_barcode_section(
        self,
        lines: List[str],
        barcode_info: Dict[str, Optional[str]],
        printer_safe: bool,
    ) -> None:
        lines.append("")

        if barcode_info.get("top"):
            lines.append(self._center(barcode_info["top"]))

        barcode = barcode_info.get("barcode")
        if barcode:
            label = barcode_info.get("label", "")
            try:
                qr_gen = QRCodeGenerator(paper_width=self.config.paper_width)
                if printer_safe:
                    qr_ascii = qr_gen.generate_printer_safe_ascii(barcode)
                else:
                    qr_ascii = qr_gen.generate_ascii_art(barcode)

                if qr_ascii:
                    if label:
                        lines.append(self._center(label))
                    lines.append("")
                    for qr_line in qr_ascii.split("\n"):
                        lines.append(self._center(qr_line))
                    lines.append("")
                else:
                    self._append_barcode_fallback(lines, label, barcode)
            except Exception as exc:
                logger.warning("QR generation failed: %s – falling back to text", exc)
                self._append_barcode_fallback(lines, label, barcode)

        if barcode_info.get("bottom"):
            lines.append(self._center(barcode_info["bottom"]))

    def _append_barcode_fallback(
        self, lines: List[str], label: str, barcode: str
    ) -> None:
        if label:
            lines.append(self._center(label))
        lines.append(self._center(barcode))

    # -- text helpers ------------------------------------------------------

    def _center(self, text: str) -> str:
        """Center *text* within the configured paper width."""
        text = str(text)[: self.config.paper_width]
        pad = (self.config.paper_width - len(text)) // 2
        return " " * pad + text

    def _wrap(self, text: str, indent: int = 0) -> str:
        """Word-wrap *text* to fit the paper width."""
        text = str(text)
        if not self.config.wrap_text or len(text) <= self.config.paper_width:
            return text

        # Auto-detect leading whitespace so wrapped continuation lines
        # keep the same indentation as the original text.
        if indent == 0:
            indent = len(text) - len(text.lstrip(" "))

        words = text.split()
        result_lines: List[str] = []
        current = " " * indent

        for word in words:
            if len(current) + len(word) + 1 > self.config.paper_width:
                if current.strip():
                    result_lines.append(current)
                current = " " * indent + word
            else:
                current += (" " if current.strip() else "") + word

        if current.strip():
            result_lines.append(current)

        return "\n".join(result_lines)


# ---------------------------------------------------------------------------
#  Printer (renderer + USB hardware)
# ---------------------------------------------------------------------------

class TicketPrinter:
    """
    High-level interface for printing template-based tickets.

    Combines TicketTemplate, TicketRenderer and the ZJ8360Printer driver.
    """

    def __init__(
        self,
        printer: "ZJ8360Printer",
        template: TicketTemplate,
        config: Optional[PrinterConfig] = None,
    ):
        self.printer = printer
        self.template = template
        self.renderer = TicketRenderer(template, config)

    # -- simple print (text only, QR as ASCII art) -------------------------

    def print_ticket(
        self, data: Dict[str, Any], cut_paper: bool = True, feed_lines: int = 3
    ) -> bool:
        """Print a ticket as plain text (QR rendered as ASCII art)."""
        try:
            text = self.renderer.render_to_text(data)

            self.printer.set_alignment("left")
            self.printer.set_font_size(1, 1)
            self.printer.set_bold(False)

            if not self.printer.print_text(text):
                logger.error("Failed to print ticket text")
                return False

            if feed_lines > 0:
                self.printer.feed_paper(feed_lines)
            if cut_paper:
                self.printer.cut_paper()

            return True
        except Exception as exc:
            logger.error("Error printing ticket: %s", exc)
            return False

    # -- formatted print (native QR via ESC Z) -----------------------------

    def print_formatted_ticket(
        self, data: Dict[str, Any], cut_paper: bool = True, feed_lines: int = 3
    ) -> bool:
        """
        Imprimer un ticket avec :
        - Images raster envoyées via commandes ESC/POS natives
        - QR code natif via la commande ESC Z
        - Corps texte encodé en CP850

        L'ordre d'impression est :
          1. Images d'en-tête (position "header")
          2. Corps texte (sans QR ni images)
          3. QR code natif (si présent)
          4. Images après les détails (position "after_details")
          5. Avance papier + coupe
        """
        try:
            # -- Résolution des sections image --
            rendered = self.template.render_full(
                {**data, "_paper_width": self.renderer.config.paper_width}
            )
            images = rendered.get("images", [])

            # 1. Images d'en-tête
            for img_info in images:
                if img_info.get("position") == "header":
                    self._send_image(img_info)

            # 2. Corps texte (sans QR ni images)
            text_output = self.renderer._render_ticket_without_qr(data)
            self.printer.set_alignment("left")
            for line in text_output.split("\n"):
                self.printer.print_text(line)

            # 3. QR code natif (si présent)
            barcode_data = data.get("qr_code", {}).get("value", "")
            if barcode_data:
                self._send_native_qr(data, barcode_data)

            # 4. Images après les détails
            for img_info in images:
                if img_info.get("position") == "after_details":
                    self._send_image(img_info)

            # 5. Avance papier + coupe
            self.printer.set_alignment("center")
            if feed_lines > 0:
                self.printer.feed_paper(feed_lines)
            if cut_paper:
                self.printer.cut_paper()
                time.sleep(0.5)

            return True
        except Exception as exc:
            logger.error("Error printing formatted ticket: %s", exc)
            return False

    # -- image helpers -----------------------------------------------------

    def _send_image(self, image_info: dict) -> bool:
        """
        Charger une image depuis ``image_info`` et l'envoyer à l'imprimante
        en tant que bitmap ESC/POS raster.

        Args:
            image_info: dict avec clés ``source``, ``source_type``,
                        ``width`` (px), ``align``

        Returns:
            True si envoyé avec succès, False sinon.
        """
        try:
            escpos_bytes = ImageLoader.build_escpos_from_info(image_info)
            if not escpos_bytes:
                logger.warning(
                    "_send_image: impossible de générer les octets ESC/POS "
                    "pour '%s'",
                    image_info.get("source", "?"),
                )
                return False
            align = image_info.get("align", "center")
            return self.printer.print_image_escpos(escpos_bytes, alignment=align)
        except Exception as exc:
            logger.warning("_send_image: %s", exc)
            return False

    # -- QR code helpers ---------------------------------------------------

    def _send_native_qr(self, data: Dict[str, Any], barcode_data: str) -> None:
        """Send the native ESC Z QR command to the printer."""
        label = data.get("qr_code", {}).get("label", "")
        self.printer.set_alignment("center")
        if label:
            self.printer.print_text("")
            self.printer.print_text(label)
            self.printer.print_text("")

        try:
            qr_gen = QRCodeGenerator()
            escpos_cmd = qr_gen.generate_native_qr_command(
                barcode_data, version=0, ec_level="M"
            )
            if escpos_cmd:
                logger.info("Sending ESC Z QR command (%d bytes)", len(escpos_cmd))
                self.printer.device.write(self.printer.endpoint_out, escpos_cmd)
                self.printer.print_text("")
            else:
                logger.warning("Failed to generate ESC Z QR command")
        except Exception as exc:
            logger.error("Failed to print QR code: %s", exc)

    def _send_qr_with_fallback(self, data: str) -> bool:
        """
        Try the native ESC Z command first; fall back to a raster image
        if the native command fails.
        """
        qr_gen = QRCodeGenerator()

        # Attempt 1: native ESC Z
        try:
            cmd = qr_gen.generate_native_qr_command(data, version=0, ec_level="M")
            if cmd:
                self.printer.device.write(self.printer.endpoint_out, cmd)
                self.printer.print_text("")
                return True
        except Exception as exc:
            logger.debug("Native QR command failed: %s – trying raster", exc)

        # Attempt 2: raster image
        try:
            cmd = qr_gen.generate_escpos_image(data, size=QRCodeGenerator.TINY)
            if cmd:
                self.printer.device.write(self.printer.endpoint_out, cmd)
                self.printer.print_text("")
                return True
        except Exception as exc:
            logger.debug("Raster QR print failed: %s", exc)

        return False

    def print_qr_code(
        self, data: str, label: Optional[str] = None, centered: bool = True
    ) -> bool:
        """Print a standalone QR code (raster image) to the printer."""
        try:
            qr_gen = QRCodeGenerator()
            escpos_cmd = qr_gen.generate_escpos_image(data)
            if not escpos_cmd:
                logger.error("Failed to generate QR code")
                return False

            if label:
                if centered:
                    self.printer.set_alignment("center")
                self.printer.print_text(label)

            if centered:
                self.printer.set_alignment("center")

            self.printer.device.write(self.printer.endpoint_out, escpos_cmd)

            if centered:
                self.printer.set_alignment("left")

            return True
        except Exception as exc:
            logger.error("Error printing QR code: %s", exc)
            return False
