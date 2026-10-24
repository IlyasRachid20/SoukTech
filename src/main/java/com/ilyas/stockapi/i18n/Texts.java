package com.ilyas.stockapi.i18n;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.MessageSource;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.context.support.DefaultMessageSourceResolvable;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * The texts in messages*.properties, in the right language:
 * - for an answer, the language of the request (Accept-Language), English when it has none;
 * - for a text stored in the shop's records (a stock reason, an order note), the shop's own
 *   language (app.locale), whoever made the change, so the history reads in one language.
 */
@Component
public class Texts {

    private final MessageSource messages;
    private final Locale shopLocale;

    public Texts(MessageSource messages, @Value("${app.locale:fr}") Locale shopLocale) {
        this.messages = messages;
        this.shopLocale = shopLocale;
    }

    /** In the language of the request being answered (set by Spring MVC from Accept-Language). */
    public String forRequest(String code, Object... args) {
        return messages.getMessage(code, args, LocaleContextHolder.getLocale());
    }

    /**
     * In the request's language, for code that runs before Spring MVC (the security filters):
     * Accept-Language if sent, English otherwise. Not the servlet's own default, which is the
     * server's language and would change from one machine to another.
     */
    public String forRequest(HttpServletRequest request, String code, Object... args) {
        Locale locale = request.getHeader("Accept-Language") == null ? Locale.ENGLISH : request.getLocale();
        return messages.getMessage(code, args, locale);
    }

    /** In the shop's language (app.locale), for texts written into its records. */
    public String forShop(String code, Object... args) {
        return messages.getMessage(code, args, shopLocale);
    }

    /** A text resolved in the same language as the sentence it is placed in, e.g. an order status. */
    public static MessageSourceResolvable nested(String code) {
        return new DefaultMessageSourceResolvable(code);
    }
}
