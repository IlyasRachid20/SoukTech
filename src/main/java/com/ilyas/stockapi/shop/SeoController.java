package com.ilyas.stockapi.shop;

import com.ilyas.stockapi.exception.NotFoundException;
import com.ilyas.stockapi.i18n.Texts;
import com.ilyas.stockapi.shop.ShopDtos.ShopCategory;
import com.ilyas.stockapi.shop.ShopDtos.ShopProductDetail;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.util.HtmlUtils;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What search engines and link previews (WhatsApp, Facebook) read.
 *
 * The shop is a React app: its pages are built in the browser. A crawler that does not run
 * JavaScript, and the preview WhatsApp makes of a link, only see the HTML the server sends. So for the
 * shop's pages this controller sends the built index.html with the head filled in for that page: title,
 * description, canonical address, Open Graph tags, structured data (schema.org). React then takes over
 * as usual. It also answers with the right status: 404 for a product that does not exist, 301 for a
 * product opened with an old or wrong name in its address, and "noindex" for the cart, the checkout and
 * the search results. Plus /robots.txt and /sitemap.xml.
 *
 * The texts are in the shop's language (app.locale), from messages*.properties. The page is the same
 * whichever language the visitor reads the shop in: the Arabic version is not a separate address.
 */
@Controller
public class SeoController {

    private static final Pattern PRODUCT_ADDRESS = Pattern.compile("^(\\d{1,18})(?:-.*)?$");
    private static final Pattern TITLE = Pattern.compile("<title>.*?</title>", Pattern.DOTALL);
    private static final MediaType HTML = new MediaType("text", "html", StandardCharsets.UTF_8);
    private static final int SITEMAP_LIMIT = 50_000; // the protocol's maximum for one file
    private static final int DESCRIPTION_SNIPPET = 120;
    private static final String DEFAULT_IMAGE = "/og-image.png"; // 1200 x 630, in the built files

    private final ShopService shop;
    private final ShopProperties properties;
    private final Texts texts;
    private final Locale shopLocale;
    private volatile String template; // the built index.html, read once

    public SeoController(ShopService shop, ShopProperties properties, Texts texts,
                         @Value("${app.locale:fr}") Locale shopLocale) {
        this.shop = shop;
        this.properties = properties;
        this.texts = texts;
        this.shopLocale = shopLocale;
    }

    @GetMapping("/")
    public ResponseEntity<String> home(HttpServletRequest request) {
        String base = base(request);
        String name = properties.name();
        Head head = new Head(texts.forShop("seo.home.title", name), texts.forShop("seo.home.description"), base + "/")
                .image(base + DEFAULT_IMAGE, 1200, 630)
                .structured("{\"@context\":\"https://schema.org\",\"@type\":\"Organization\",\"name\":" + json(name)
                        + ",\"url\":" + json(base + "/") + ",\"logo\":" + json(base + "/icon-512.png") + "}")
                .structured("{\"@context\":\"https://schema.org\",\"@type\":\"WebSite\",\"name\":" + json(name)
                        + ",\"url\":" + json(base + "/") + ",\"potentialAction\":{\"@type\":\"SearchAction\",\"target\":"
                        + json(base + "/boutique?search={search_term_string}")
                        + ",\"query-input\":\"required name=search_term_string\"}}");
        return page(HttpStatus.OK, head, base);
    }

    // The catalog, or one category of it. A search is for visitors, not for the index
    @GetMapping("/boutique")
    public ResponseEntity<String> catalog(@RequestParam(required = false) String category,
                                          @RequestParam(required = false) String search, HttpServletRequest request) {
        String base = base(request);
        String name = properties.name();
        if (category == null || category.isBlank()) {
            Head head = new Head(texts.forShop("seo.catalog.title", name), texts.forShop("seo.catalog.description"), base + "/boutique")
                    .image(base + DEFAULT_IMAGE, 1200, 630)
                    .noindex(search != null && !search.isBlank());
            return page(HttpStatus.OK, head, base);
        }
        ShopCategory found = shop.categories().stream().filter(c -> c.slug().equals(category)).findFirst().orElse(null);
        if (found == null) {
            return notFound(base);
        }
        Head head = new Head(texts.forShop("seo.category.title", found.name(), name),
                texts.forShop("seo.category.description", found.name()), base + "/boutique?category=" + found.slug())
                .image(base + (found.imageUrl() != null ? found.imageUrl() : DEFAULT_IMAGE), null, null)
                .noindex(search != null && !search.isBlank());
        return page(HttpStatus.OK, head, base);
    }

    // A product. Its address is /p/<id>-<name>: the number finds it, the name is only for reading, and
    // a wrong or old name goes (301) to the right one so every product has one address
    @GetMapping("/p/{idSlug}")
    public ResponseEntity<String> product(@PathVariable String idSlug, @RequestParam(required = false) String lang,
                                          HttpServletRequest request) {
        String base = base(request);
        Matcher address = PRODUCT_ADDRESS.matcher(idSlug);
        if (!address.matches()) {
            return notFound(base);
        }
        ShopProductDetail product;
        try {
            product = shop.product(Long.parseLong(address.group(1)));
        } catch (NotFoundException e) {
            return notFound(base);
        }
        String right = product.id() + (product.slug().isEmpty() ? "" : "-" + product.slug());
        if (!idSlug.equals(right)) {
            String keep = "ar".equals(lang) || "fr".equals(lang) ? "?lang=" + lang : "";
            return ResponseEntity.status(HttpStatus.MOVED_PERMANENTLY).location(URI.create("/p/" + right + keep)).build();
        }

        String url = base + "/p/" + right;
        String price = money(product.price());
        String description = texts.forShop("seo.product.description", product.name(), price);
        String snippet = snippet(product.description());
        if (!snippet.isEmpty()) {
            description = description + " " + snippet;
        }
        List<String> images = product.images().stream().map(image -> base + image.url()).toList();
        Head head = new Head(texts.forShop("seo.product.title", product.name(), properties.name()), description, url)
                .type("product");
        if (product.images().isEmpty()) {
            head.image(base + DEFAULT_IMAGE, 1200, 630);
        } else {
            head.image(images.get(0), product.images().get(0).width(), product.images().get(0).height());
        }
        head.structured(productJson(product, url, images)).structured(breadcrumbJson(product, base, url));
        return page(HttpStatus.OK, head, base);
    }

    // Pages made for the visitor alone: the cart, the checkout, an order and its tracking
    @GetMapping({"/panier", "/commande", "/commande/{number}", "/suivi"})
    public ResponseEntity<String> privatePages(HttpServletRequest request) {
        String path = request.getRequestURI();
        String key = path.startsWith("/panier") ? "seo.page.cart"
                : path.equals("/commande") ? "seo.page.checkout"
                : path.startsWith("/commande/") ? "seo.page.order" : "seo.page.track";
        String base = base(request);
        Head head = new Head(texts.forShop("seo.product.title", texts.forShop(key), properties.name()),
                texts.forShop("seo.home.description"), base + path).noindex(true);
        return page(HttpStatus.OK, head, base);
    }

    @GetMapping(value = "/robots.txt", produces = "text/plain;charset=UTF-8")
    @ResponseBody
    public String robots(HttpServletRequest request) {
        // The pictures are under /api/: allowed on purpose, search engines show them next to the products
        return """
                User-agent: *
                Allow: /api/images/
                Disallow: /api/
                Disallow: /admin
                Disallow: /panier
                Disallow: /commande
                Disallow: /suivi

                Sitemap: %s/sitemap.xml
                """.formatted(base(request));
    }

    @GetMapping(value = "/sitemap.xml", produces = "application/xml;charset=UTF-8")
    @ResponseBody
    public ResponseEntity<String> sitemap(HttpServletRequest request) {
        String base = base(request);
        StringBuilder xml = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n")
                .append("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");
        List<String> urls = new ArrayList<>();
        urls.add(base + "/");
        urls.add(base + "/boutique");
        shop.categories().forEach(category -> urls.add(base + "/boutique?category=" + category.slug()));
        shop.sitemapProducts(SITEMAP_LIMIT).forEach(p -> urls.add(base + "/p/" + p.id() + (p.slug().isEmpty() ? "" : "-" + p.slug())));
        urls.stream().limit(SITEMAP_LIMIT).forEach(url -> xml.append("  <url><loc>").append(esc(url)).append("</loc></url>\n"));
        xml.append("</urlset>\n");
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePublic()).body(xml.toString());
    }

    // ---- building a page ----

    private ResponseEntity<String> notFound(String base) {
        Head head = new Head(texts.forShop("seo.product.title", texts.forShop("seo.page.notFound"), properties.name()),
                texts.forShop("seo.home.description"), null).noindex(true);
        return page(HttpStatus.NOT_FOUND, head, base);
    }

    // The built index.html with this page's head: its title replaced, its tags added at the end of <head>
    private ResponseEntity<String> page(HttpStatus status, Head head, String base) {
        String html = template();
        if (html == null) {
            return ResponseEntity.notFound().build(); // development: React runs on Vite, nothing is built here
        }
        html = TITLE.matcher(html).replaceFirst(Matcher.quoteReplacement("<title>" + esc(head.title) + "</title>"));
        int end = html.indexOf("</head>");
        if (end >= 0) {
            html = html.substring(0, end) + head.tags(properties.name()) + html.substring(end);
        }
        return ResponseEntity.status(status).contentType(HTML).cacheControl(CacheControl.noCache()).body(html);
    }

    private String template() {
        String html = template;
        if (html == null) {
            ClassPathResource index = new ClassPathResource("/static/index.html");
            if (!index.exists()) {
                return null;
            }
            try (var in = index.getInputStream()) {
                html = new String(in.readAllBytes(), StandardCharsets.UTF_8);
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
            template = html;
        }
        return html;
    }

    // The shop's own address: the configured one, or the one this request came to (behind a proxy, the
    // forwarded host and scheme: https on the hosting platform)
    private String base(HttpServletRequest request) {
        String configured = properties.publicUrl();
        if (configured != null && !configured.isBlank()) {
            return configured.trim().replaceAll("/+$", "");
        }
        int port = request.getServerPort();
        boolean standard = port <= 0 || (request.getScheme().equals("http") && port == 80) || (request.getScheme().equals("https") && port == 443);
        return request.getScheme() + "://" + request.getServerName() + (standard ? "" : ":" + port);
    }

    private String money(BigDecimal amount) {
        NumberFormat format = NumberFormat.getNumberInstance(shopLocale);
        format.setMinimumFractionDigits(2);
        format.setMaximumFractionDigits(2);
        return format.format(amount) + " " + texts.forShop("seo.currency");
    }

    // The start of the description, cut at a word, for the preview under the title
    private static String snippet(String description) {
        if (description == null) {
            return "";
        }
        String plain = description.replaceAll("\\s+", " ").trim();
        if (plain.length() <= DESCRIPTION_SNIPPET) {
            return plain;
        }
        int cut = plain.lastIndexOf(' ', DESCRIPTION_SNIPPET);
        return plain.substring(0, cut > 40 ? cut : DESCRIPTION_SNIPPET).replaceAll("[\\s,;:.-]+$", "") + "…";
    }

    private String productJson(ShopProductDetail product, String url, List<String> images) {
        String availability = switch (product.availability()) {
            case IN_STOCK -> "InStock";
            case FEW_LEFT -> "LimitedAvailability";
            case OUT_OF_STOCK -> "OutOfStock";
        };
        StringBuilder json = new StringBuilder("{\"@context\":\"https://schema.org\",\"@type\":\"Product\",\"name\":")
                .append(json(product.name())).append(",\"sku\":").append(json(String.valueOf(product.id())));
        if (product.description() != null && !product.description().isBlank()) {
            json.append(",\"description\":").append(json(product.description().trim()));
        }
        if (!images.isEmpty()) {
            json.append(",\"image\":[").append(String.join(",", images.stream().map(SeoController::json).toList())).append("]");
        }
        if (product.category() != null) {
            json.append(",\"category\":").append(json(product.category().name()));
        }
        return json.append(",\"offers\":{\"@type\":\"Offer\",\"url\":").append(json(url))
                .append(",\"priceCurrency\":\"MAD\",\"price\":").append(json(product.price().setScale(2).toPlainString()))
                .append(",\"availability\":\"https://schema.org/").append(availability).append("\"}}").toString();
    }

    private String breadcrumbJson(ShopProductDetail product, String base, String url) {
        List<String> items = new ArrayList<>();
        items.add(crumb(1, texts.forShop("seo.breadcrumb.home"), base + "/"));
        if (product.category() != null) {
            items.add(crumb(items.size() + 1, product.category().name(), base + "/boutique?category=" + product.category().slug()));
        }
        items.add(crumb(items.size() + 1, product.name(), url));
        return "{\"@context\":\"https://schema.org\",\"@type\":\"BreadcrumbList\",\"itemListElement\":[" + String.join(",", items) + "]}";
    }

    private static String crumb(int position, String name, String url) {
        return "{\"@type\":\"ListItem\",\"position\":" + position + ",\"name\":" + json(name) + ",\"item\":" + json(url) + "}";
    }

    // Only what could change the page's meaning (& < > " '): accents and the like stay readable
    static String esc(String text) {
        return HtmlUtils.htmlEscape(text, "UTF-8");
    }

    // A JSON string for a <script> block: quotes and control characters escaped, and "<" too, so that
    // a product named "</script>..." cannot end the block
    static String json(String text) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : text.toCharArray()) {
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                case '<' -> out.append("\\u003c");
                case '>' -> out.append("\\u003e");
                case '&' -> out.append("\\u0026");
                case ' ' -> out.append("\\u2028");
                case ' ' -> out.append("\\u2029");
                default -> {
                    if (c < 0x20) {
                        out.append(String.format("\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        return out.append('"').toString();
    }

    /** The head of one page. */
    private static final class Head {
        private final String title;
        private final String description;
        private final String canonical; // null: none (a page that does not exist)
        private String type = "website";
        private String image;
        private Integer imageWidth;
        private Integer imageHeight;
        private boolean noindex;
        private final List<String> structured = new ArrayList<>();

        Head(String title, String description, String canonical) {
            this.title = title;
            this.description = description;
            this.canonical = canonical;
        }

        Head type(String type) {
            this.type = type;
            return this;
        }

        Head image(String url, Integer width, Integer height) {
            this.image = url;
            this.imageWidth = width;
            this.imageHeight = height;
            return this;
        }

        Head noindex(boolean noindex) {
            this.noindex = noindex;
            return this;
        }

        Head structured(String json) {
            structured.add(json);
            return this;
        }

        String tags(String siteName) {
            StringBuilder tags = new StringBuilder("\n    <!-- Search engines and link previews: this page's description (SeoController) -->\n");
            meta(tags, "name", "description", description);
            if (noindex) {
                meta(tags, "name", "robots", "noindex, follow");
            }
            if (canonical != null) {
                tags.append("    <link rel=\"canonical\" href=\"").append(esc(canonical)).append("\" />\n");
                meta(tags, "property", "og:url", canonical);
            }
            meta(tags, "property", "og:type", type);
            meta(tags, "property", "og:site_name", siteName);
            meta(tags, "property", "og:title", title);
            meta(tags, "property", "og:description", description);
            if (image != null) {
                meta(tags, "property", "og:image", image);
                if (imageWidth != null && imageHeight != null) {
                    meta(tags, "property", "og:image:width", String.valueOf(imageWidth));
                    meta(tags, "property", "og:image:height", String.valueOf(imageHeight));
                }
                meta(tags, "name", "twitter:card", "summary_large_image");
                meta(tags, "name", "twitter:image", image);
            } else {
                meta(tags, "name", "twitter:card", "summary");
            }
            meta(tags, "name", "twitter:title", title);
            meta(tags, "name", "twitter:description", description);
            structured.forEach(json -> tags.append("    <script type=\"application/ld+json\">").append(json).append("</script>\n"));
            return tags.append("  ").toString();
        }

        private static void meta(StringBuilder tags, String attribute, String name, String content) {
            tags.append("    <meta ").append(attribute).append("=\"").append(name).append("\" content=\"").append(esc(content)).append("\" />\n");
        }
    }
}
