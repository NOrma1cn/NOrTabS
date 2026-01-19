package expo.modules.composesandbox

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ExpoComposeSandboxModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("ExpoComposeSandbox")

        // 这里的 View<ComposeSandboxView> 对应你刚刚创建的类
        View(ComposeSandboxView::class) {
            // 如果需要从 JS 传参数（如歌曲名），在这里定义 Prop
            Prop("name") { view: ComposeSandboxView, prop: String ->
                // 处理属性
            }
        }
    }
}