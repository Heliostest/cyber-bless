package com.helio.blessingwidgets

import org.junit.Assert.*
import org.junit.Test

class WidgetCoverSizeTest {
  @Test fun resizingSelectsSquareDetailCoverOnlyWhenBothDimensionsFit() {
    assertEquals(WidgetCoverSize.SMALL, widgetCoverSize(140f, 140f))
    assertEquals(WidgetCoverSize.MEDIUM, widgetCoverSize(300f, 140f))
    assertEquals(WidgetCoverSize.LARGE, widgetCoverSize(300f, 300f))
    assertEquals(WidgetCoverSize.LARGE, widgetCoverSize(420f, 360f))
    assertEquals(WidgetCoverSize.MEDIUM, widgetCoverSize(420f, 299f))
    assertEquals(WidgetCoverSize.SMALL, widgetCoverSize(299f, 420f))
    assertEquals(R.drawable.blessing_preview_woodfish_small,
      WidgetCatalog.cover("woodfish", widgetCoverSize(140f, 140f)))
    assertEquals(R.drawable.blessing_preview_woodfish_medium,
      WidgetCatalog.cover("woodfish", widgetCoverSize(300f, 140f)))
    assertEquals(R.drawable.blessing_preview_woodfish_large,
      WidgetCatalog.cover("woodfish", widgetCoverSize(300f, 300f)))
  }

  @Test fun everyVisibleSceneUsesDistinctCoversAndHiddenOrUnknownScenesUseTheGenericCover() {
    val visibleIds = WidgetCatalog.scenes.keys - WidgetCatalog.hiddenSceneIds
    assertTrue(visibleIds.isNotEmpty())
    for (size in WidgetCoverSize.entries) {
      val generic = WidgetCatalog.cover(null, size)
      val covers = visibleIds.map { WidgetCatalog.cover(it, size) }
      assertEquals(covers.size, covers.toSet().size)
      assertFalse(covers.contains(generic))
      assertEquals(generic, WidgetCatalog.cover("unknown-scene", size))
      for (hiddenId in WidgetCatalog.hiddenSceneIds) {
        assertEquals(generic, WidgetCatalog.cover(hiddenId, size))
      }
    }
    for (id in visibleIds) {
      assertEquals(3, WidgetCoverSize.entries.map { WidgetCatalog.cover(id, it) }.toSet().size)
    }
  }
}
