package com.ilyas.stockapi;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.anonymous;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ilyas.stockapi.entity.Customer;
import com.ilyas.stockapi.entity.Product;
import com.ilyas.stockapi.repository.CustomerRepository;
import com.ilyas.stockapi.repository.ProductRepository;
import com.jayway.jsonpath.JsonPath;
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

/**
 * The API answers in the request's language (Accept-Language: the shop's interface asks for French),
 * English without one; texts written into the shop's records follow the shop's language (app.locale,
 * French by default: the other test classes set English).
 */
@SpringBootTest(properties = "app.locale=fr")
@AutoConfigureMockMvc
@WithMockUser(username = "sara", roles = "ADMIN")
@Transactional
class LocalizationTests {

	private static final String FRENCH = "fr-MA, fr;q=0.9";
	private static final String ARABIC = "ar-MA, ar;q=0.9";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ProductRepository productRepository;

	@Autowired
	private CustomerRepository customerRepository;

	private long phone;
	private long customer;

	@BeforeEach
	void shop() {
		Product product = new Product();
		product.setName("Galaxy S26");
		product.setPrice(new BigDecimal("9500.00"));
		product.setQuantity(2);
		phone = productRepository.save(product).getId();
		Customer ahmed = new Customer();
		ahmed.setName("Ahmed");
		customer = customerRepository.save(ahmed).getId();
	}

	@Test
	void aBusinessRuleIsExplainedInFrenchWhenTheRequestAsksForIt() throws Exception {
		sell(5, FRENCH)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("Stock insuffisant pour « Galaxy S26 » : 2 disponibles, 5 demandés"));
	}

	@Test
	void withoutAcceptLanguageTheAnswerIsInEnglish() throws Exception {
		sell(5, null)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value("Not enough stock for product 'Galaxy S26': 2 available, 5 requested"));
	}

	@Test
	void aLanguageWithoutItsOwnTextsGetsEnglish() throws Exception {
		sell(5, "de-DE")
				.andExpect(jsonPath("$.error").value("Not enough stock for product 'Galaxy S26': 2 available, 5 requested"));
	}

	@Test
	void validationMessagesAreInFrenchToo() throws Exception {
		// One of the validator's own messages, and one of the API's (the pattern of a username)
		send(post("/api/products"), "{\"name\":\"\",\"price\":1}", FRENCH)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.name").value("ne doit pas être vide"));
		send(post("/api/users"), "{\"username\":\"Sara Admin\",\"password\":\"long-enough-1\",\"role\":\"CASHIER\"}", FRENCH)
				.andExpect(jsonPath("$.errors.username").value("ne peut contenir que des lettres, des chiffres, « . », « _ » et « - »"));
		send(post("/api/users"), "{\"username\":\"Sara Admin\",\"password\":\"long-enough-1\",\"role\":\"CASHIER\"}", null)
				.andExpect(jsonPath("$.errors.username").value("may only contain letters, digits, '.', '_' and '-'"));
	}

	@Test
	void theShopsVisitorsCanBeAnsweredInArabic() throws Exception {
		// Tracking an order that does not exist, then a phone number that is not one
		mockMvc.perform(post("/api/shop/orders/track").with(anonymous()).header("Accept-Language", ARABIC)
						.contentType(MediaType.APPLICATION_JSON).content("{\"orderNumber\":\"TS-AAAAAA\",\"phone\":\"0612345678\"}"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.error").value("لا يوجد طلب برقم TS-AAAAAA مرتبط بهذا الهاتف"));
		mockMvc.perform(post("/api/shop/orders").with(anonymous()).header("Accept-Language", ARABIC)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"name\":\"Visiteur\",\"phone\":\"abc\",\"city\":\"Rabat\",\"address\":\"1 rue X\","
								+ "\"items\":[{\"productId\":" + phone + ",\"quantity\":1}]}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.phone").value("يجب أن يكون رقم هاتف صالحًا، مثال: 06 12 34 56 78"));
		// What the Arabic file does not have is answered in English, not left empty
		sell(5, ARABIC)
				.andExpect(jsonPath("$.error").value("Not enough stock for product 'Galaxy S26': 2 available, 5 requested"));
	}

	@Test
	void anOrderStatusIsNamedInTheSentencesLanguage() throws Exception {
		long order = placeOrder();
		changeStatus(order, "CANCELLED", null).andExpect(status().isOk());

		changeStatus(order, "CONFIRMED", FRENCH)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.matchesPattern(
						"La commande TS-[A-Z0-9]{6} est annulée : elle ne peut pas passer à « confirmée »")));
		changeStatus(order, "CONFIRMED", null)
				.andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.matchesPattern(
						"Order TS-[A-Z0-9]{6} is cancelled and can't become confirmed")));
	}

	@Test
	void theShopsRecordsAreWrittenInTheShopsLanguageWhoeverAsks() throws Exception {
		// Asked in English: the stock history still reads in French, the shop's language
		String json = sell(1, null).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		Number sale = JsonPath.read(json, "$.id");
		mockMvc.perform(get("/api/stock-movements").param("productId", String.valueOf(phone)))
				.andExpect(jsonPath("$.content[0].reason").value("Vente n° " + sale));

		long order = placeOrder();
		mockMvc.perform(get("/api/orders/" + order))
				.andExpect(jsonPath("$.history[0].note").value("Commandée en ligne"));
		changeStatus(order, "CANCELLED", null).andExpect(status().isOk());
		mockMvc.perform(get("/api/stock-movements").param("productId", String.valueOf(phone)))
				.andExpect(jsonPath("$.content[0].reason").value(org.hamcrest.Matchers.matchesPattern("Commande TS-[A-Z0-9]{6} annulée")));
	}

	@Nested
	class BeforeTheApiItself {

		// Answered by the security filters, before Spring MVC
		@Test
		@WithMockUser(username = "sara", roles = "CASHIER")
		void accessDeniedIsInFrench() throws Exception {
			mockMvc.perform(get("/api/reports/summary").header("Accept-Language", FRENCH))
					.andExpect(status().isForbidden())
					.andExpect(jsonPath("$.error").value("Accès refusé : votre rôle ne permet pas cette action"));
		}

		@Test
		void aMissingLoginIsInFrenchOrEnglish() throws Exception {
			mockMvc.perform(get("/api/products").with(anonymous()).header("Accept-Language", FRENCH))
					.andExpect(status().isUnauthorized())
					.andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.startsWith("Connexion requise")));
			mockMvc.perform(get("/api/products").with(anonymous()))
					.andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.startsWith("Authentication required")));
		}

		@Test
		void aWrongPasswordIsInFrench() throws Exception {
			mockMvc.perform(post("/api/auth/login").with(anonymous()).header("Accept-Language", FRENCH)
							.contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"nobody\",\"password\":\"wrong-password\"}"))
					.andExpect(status().isUnauthorized())
					.andExpect(jsonPath("$.error").value("Identifiant ou mot de passe incorrect"));
		}
	}

	private ResultActions sell(int quantity, String language) throws Exception {
		return send(post("/api/sales"), "{\"customerId\":" + customer + ",\"items\":[{\"productId\":" + phone + ",\"quantity\":" + quantity + "}]}", language);
	}

	private long placeOrder() throws Exception {
		String json = mockMvc.perform(post("/api/shop/orders").with(anonymous()).contentType(MediaType.APPLICATION_JSON)
						.content("{\"name\":\"Visiteur\",\"phone\":\"0612345678\",\"city\":\"Rabat\",\"address\":\"1 rue X\","
								+ "\"items\":[{\"productId\":" + phone + ",\"quantity\":1}]}"))
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		String number = JsonPath.read(json, "$.orderNumber");
		String found = mockMvc.perform(get("/api/orders").param("search", number)).andReturn().getResponse().getContentAsString();
		return ((Number) JsonPath.read(found, "$.content[0].id")).longValue();
	}

	private ResultActions changeStatus(long order, String status, String language) throws Exception {
		return send(post("/api/orders/" + order + "/status"), "{\"status\":\"" + status + "\"}", language);
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String body, String language) throws Exception {
		if (language != null) {
			request.header("Accept-Language", language);
		}
		return mockMvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(body));
	}
}
