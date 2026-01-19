package expo.modules.composesandbox

import android.content.Context
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.findViewTreeLifecycleOwner
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.lifecycle.setViewTreeViewModelStoreOwner
import androidx.savedstate.findViewTreeSavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

class ComposeSandboxView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
    private val viewModelStore = ViewModelStore()
    
    private val composeView = ComposeView(context).apply {
        setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)
        setContent {
            MaterialTheme {
                TestComposableScreen()
            }
        }
    }

    init {
        addView(composeView)
    }

    // 关键修复：手动关联生命周期管理器，防止 Expo 环境下闪退
    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        findViewTreeLifecycleOwner()?.let { lifecycleOwner ->
            composeView.setViewTreeLifecycleOwner(lifecycleOwner)
        }
        findViewTreeSavedStateRegistryOwner()?.let { owner ->
            composeView.setViewTreeSavedStateRegistryOwner(owner)
        }
        // 设置 ViewModelStoreOwner
        composeView.setViewTreeViewModelStoreOwner(object : ViewModelStoreOwner {
            override val viewModelStore: ViewModelStore
                get() = this@ComposeSandboxView.viewModelStore
        })
    }
    
    override fun onDetachedFromWindow() {
        super.onDetachedFromWindow()
        viewModelStore.clear()
    }
}

@Composable
private fun TestComposableScreen() {
    Box(
        modifier = Modifier.fillMaxSize(),
        contentAlignment = Alignment.Center
    ) {
        Text(text = "Compose Sandbox Test")
    }
}
