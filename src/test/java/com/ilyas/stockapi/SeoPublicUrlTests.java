package com.ilyas.stockapi;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

/** When the shop has its own address (app.shop.public-url), every address in the pages is that one. */
@SpringBootTest(properties = {"app.shop.public-url=https://souktech.ma/", "app.shop.name=Ma Boutique"})
@AutoConfigureMockMvc
class SeoPublicUrlTests {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void theConfiguredAddressAndNameAreUsedEverywhere() throws Exception {
		mockMvc.perform(get("/"))
				.andExpect(status().isOk())
				.andExpect(content().string(containsString("<title>Ma Boutique: phones and accessories</title>")))
				.andExpect(content().string(containsString("<link rel=\"canonical\" href=\"https://souktech.ma/\" />")))
				.andExpect(content().string(containsString("content=\"https://souktech.ma/og-image.png\"")))
				.andExpect(content().string(not(containsString("localhost"))));
		mockMvc.perform(get("/robots.txt"))
				.andExpect(content().string(containsString("Sitemap: https://souktech.ma/sitemap.xml")));
		mockMvc.perform(get("/sitemap.xml"))
				.andExpect(content().string(containsString("<loc>https://souktech.ma/boutique</loc>")));
	}
}
