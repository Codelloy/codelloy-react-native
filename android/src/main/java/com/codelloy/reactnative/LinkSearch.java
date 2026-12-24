package com.codelloy.reactnative;

import com.codelloy.Codelloy;

/** In Java, because the function is internal in the Kotlin code of the native SDK. */
final class LinkSearch {
    private LinkSearch() {}

    static void done() {
        Codelloy.linkSearchDone();
    }
}
