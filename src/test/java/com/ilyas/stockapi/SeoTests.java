package com.ilyas.stockapi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.anonymous;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

/**
 * What a search engine or a link preview (WhatsApp) reads: the head of each shop page, sent by the
 * server before React runs, with the right status. The built dashboard is stood in for by
 * src/test/resources/static/index.html. Test data is created through the staff API; the pages are
 * read as an anonymous visitor. The tests run in English (app.locale=en).
 */
@SpringBootTest
@AutoConfigureMockMvc
@WithMockUser(roles = "ADMIN")
@Transactional
class SeoTests {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void theHomePageHasItsOwnHeadAndStillStartsReact() throws Exception {
		String page = page("/").andExpect(status().isOk())
				.andExpect(header().string("Content-Type", containsString("text/html")))
				.andExpect(header().string("Cache-Control", containsString("no-cache")))
				.andReturn().getResponse().getContentAsString();

		assertThat(page).contains("<title>SoukTech: phones and accessories</title>")
				.contains("<link rel=\"canonical\" href=\"http://localhost/\" />")
				.contains("<meta property=\"og:image\" content=\"http://localhost/og-image.png\" />")
				.contains("<meta property=\"og:title\" content=\"SoukTech: phones and accessories\" />")
				.contains("\"@type\":\"Organization\"")
				.contains("\"@type\":\"WebSite\"")
				// The original title is replaced, not kept next to the new one
				.doesNotContain("Stock API")
				.contains("<div id=\"root\">")
				.doesNotContain("noindex");
	}

	@Test
	void aProductPageHasItsPriceItsPictureAndStructuredData() throws Exception {
		long gadgets = category("Gadgets");
		long id = product("Écouteurs Pro", "499.00", 8, gadgets, true, "Wireless earbuds with a charging case");
		mockMvc.perform(multipart("/api/products/" + id + "/images").file(new MockMultipartFile("file", png())))
				.andExpect(status().isCreated());

		String page = page("/p/" + id + "-ecouteurs-pro").andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();

		assertThat(page).contains("<title>Écouteurs Pro · SoukTech</title>")
				.contains("<link rel=\"canonical\" href=\"http://localhost/p/" + id + "-ecouteurs-pro\" />")
				.contains("<meta property=\"og:type\" content=\"product\" />")
				// A no-break space between the amount and the currency, as in the shop itself
				.contains("Écouteurs Pro at 499.00\u00a0MAD.")
				.contains("Wireless earbuds with a charging case")
				.contains("<meta property=\"og:image\" content=\"http://localhost/api/images/")
				.contains("\"@type\":\"Product\"")
				.contains("\"price\":\"499.00\",\"availability\":\"https://schema.org/InStock\"")
				.contains("\"priceCurrency\":\"MAD\"")
				.contains("\"@type\":\"BreadcrumbList\"")
				.contains("\"name\":\"Gadgets\"")
				.contains("<div id=\"root\">")
				.doesNotContain("noindex");
	}

	@Test
	void availabilityIsInTheStructuredData() throws Exception {
		long few = product("Few Seotest", "10.00", 3, null, true, null);
		long none = product("None Seotest", "10.00", 0, null, true, null);

		assertThat(body(page("/p/" + few + "-few-seotest"))).contains("https://schema.org/LimitedAvailability");
		assertThat(body(page("/p/" + none + "-none-seotest"))).contains("https://schema.org/OutOfStock");
	}

	@Test
	void aWrongOrOldNameInTheAddressGoesToTheRightOne() throws Exception {
		long id = product("Galaxy Seotest", "100.00", 5, null, true, null);

		page("/p/" + id + "-an-old-name").andExpect(status().isMovedPermanently())
				.andExpect(header().string("Location", "/p/" + id + "-galaxy-seotest"));
		page("/p/" + id).andExpect(status().isMovedPermanently())
				.andExpect(header().string("Location", "/p/" + id + "-galaxy-seotest"));
		// The choice of language in the address is kept
		page("/p/" + id + "?lang=ar").andExpect(status().isMovedPermanently())
				.andExpect(header().string("Location", "/p/" + id + "-galaxy-seotest?lang=ar"));
		page("/p/" + id + "-galaxy-seotest").andExpect(status().isOk());
	}

	@Test
	void aNameWithNoLatinLettersHasNoReadablePartInItsAddress() throws Exception {
		long id = product("هاتف", "100.00", 5, null, true, null);

		page("/p/" + id).andExpect(status().isOk())
				.andExpect(content().string(containsString("<link rel=\"canonical\" href=\"http://localhost/p/" + id + "\" />")));
		// The name is the one the front end writes: no stray dash
		page("/p/" + id + "-").andExpect(status().isMovedPermanently()).andExpect(header().string("Location", "/p/" + id));
	}

	@Test
	void aProductThatDoesNotExistOrIsHiddenIsA404ThatStillLoadsTheApp() throws Exception {
		long hidden = product("Hidden Seotest", "100.00", 5, null, false, null);

		for (String address : new String[] {"/p/999999-nothing", "/p/" + hidden + "-hidden-seotest", "/p/not-a-number"}) {
			page(address).andExpect(status().isNotFound())
					// React still starts and shows its own "not found" page
					.andExpect(content().string(containsString("<div id=\"root\">")))
					.andExpect(content().string(containsString("<meta name=\"robots\" content=\"noindex, follow\" />")))
					.andExpect(content().string(not(containsString("rel=\"canonical\""))));
		}
	}

	@Test
	void aNameCannotBreakOutOfThePage() throws Exception {
		String name = "Evil </script><script>alert(1)</script> \"quoted\" & <b>bold</b>";
		long id = product(name, "100.00", 5, null, true, "Say \"hi\" </script><script>alert(2)</script>");

		// Wrong name in the address on purpose: the redirect says where the right one is
		String right = page("/p/" + id + "-x").andExpect(status().isMovedPermanently()).andReturn().getResponse().getHeader("Location");
		String page = body(page(right));

		assertThat(page)
				.doesNotContain("<script>alert")
				.doesNotContain("</script><script>")
				.doesNotContain("<b>bold</b>")
				// In the title and the tags: HTML-escaped
				.contains("&lt;/script&gt;")
				// In the structured data: "<" written as a code
				.contains("\\u003c/script\\u003e");
	}

	@Test
	void pagesForTheVisitorAloneAreNotIndexed() throws Exception {
		for (String address : new String[] {"/panier", "/commande", "/commande/TS-ABC123", "/suivi"}) {
			page(address).andExpect(status().isOk())
					.andExpect(content().string(containsString("<meta name=\"robots\" content=\"noindex, follow\" />")))
					.andExpect(content().string(containsString("<div id=\"root\">")));
		}
		assertThat(body(page("/panier"))).contains("<title>Your cart · SoukTech</title>");
	}

	@Test
	void theCatalogAndItsCategoriesHaveTheirOwnHeads() throws Exception {
		long chargers = category("Chargers & cables");
		product("Charger Seotest", "100.00", 5, chargers, true, null);

		assertThat(body(page("/boutique"))).contains("<title>Shop · SoukTech</title>")
				.contains("<link rel=\"canonical\" href=\"http://localhost/boutique\" />")
				.doesNotContain("noindex");
		assertThat(body(page("/boutique?category=chargers-cables"))).contains("<title>Chargers &amp; cables · SoukTech</title>")
				.contains("<link rel=\"canonical\" href=\"http://localhost/boutique?category=chargers-cables\" />")
				.doesNotContain("noindex");
		// Sorting and paging are for visitors: the same canonical address
		assertThat(body(page("/boutique?category=chargers-cables&sort=price,asc&page=2")))
				.contains("<link rel=\"canonical\" href=\"http://localhost/boutique?category=chargers-cables\" />");
		// A search is for the visitor alone
		assertThat(body(page("/boutique?search=charger"))).contains("noindex");
		page("/boutique?category=nothing-here").andExpect(status().isNotFound());
	}

	@Test
	void robotsTxtKeepsPrivatePagesOutAndTheSitemapIn() throws Exception {
		mockMvc.perform(get("/robots.txt").with(anonymous())).andExpect(status().isOk())
				.andExpect(header().string("Content-Type", containsString("text/plain")))
				.andExpect(content().string(containsString("Disallow: /admin")))
				.andExpect(content().string(containsString("Disallow: /api/")))
				// The pictures are under /api/ and must stay reachable
				.andExpect(content().string(containsString("Allow: /api/images/")))
				.andExpect(content().string(containsString("Disallow: /panier")))
				.andExpect(content().string(containsString("Sitemap: http://localhost/sitemap.xml")));
	}

	@Test
	void theSitemapListsWhatIsInTheShopAndNothingElse() throws Exception {
		long chargers = category("Seotest Chargers");
		long shown = product("Shown Seotest", "100.00", 5, chargers, true, null);
		long hidden = product("Hidden Seotest", "100.00", 5, chargers, false, null);

		String xml = mockMvc.perform(get("/sitemap.xml").with(anonymous())).andExpect(status().isOk())
				.andExpect(header().string("Content-Type", containsString("application/xml")))
				.andExpect(header().string("Cache-Control", containsString("max-age=3600")))
				.andReturn().getResponse().getContentAsString();

		assertThat(xml).startsWith("<?xml version=\"1.0\" encoding=\"UTF-8\"?>")
				.contains("<loc>http://localhost/</loc>")
				.contains("<loc>http://localhost/boutique</loc>")
				.contains("<loc>http://localhost/boutique?category=seotest-chargers</loc>")
				.contains("<loc>http://localhost/p/" + shown + "-shown-seotest</loc>")
				.doesNotContain("/p/" + hidden + "-")
				.doesNotContain("/panier");
	}

	// ---- helpers ----

	private ResultActions page(String address) throws Exception {
		return mockMvc.perform(get(address).with(anonymous()).accept(MediaType.TEXT_HTML));
	}

	private static String body(ResultActions result) throws Exception {
		return result.andReturn().getResponse().getContentAsString();
	}

	private long category(String name) throws Exception {
		return idOf(send(post("/api/categories"), "{\"name\":" + quote(name) + "}"));
	}

	private long product(String name, String price, int quantity, Long categoryId, boolean published, String description) throws Exception {
		return idOf(send(post("/api/products"), "{\"name\":" + quote(name) + ",\"price\":" + price + ",\"quantity\":" + quantity
				+ ",\"categoryId\":" + categoryId + ",\"published\":" + published
				+ (description == null ? "" : ",\"description\":" + quote(description)) + "}"));
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String body) throws Exception {
		return mockMvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private static String quote(String text) {
		return "\"" + text.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
	}

	private static long idOf(ResultActions result) throws Exception {
		Number id = JsonPath.read(result.andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString(), "$.id");
		return id.longValue();
	}

	private static byte[] png() throws Exception {
		ByteArrayOutputStream bytes = new ByteArrayOutputStream();
		ImageIO.write(new BufferedImage(40, 40, BufferedImage.TYPE_INT_RGB), "png", bytes);
		return bytes.toByteArray();
	}
}
