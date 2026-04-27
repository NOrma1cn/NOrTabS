package expo.modules.musicplayer

import android.content.Context
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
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
import expo.modules.musicplayer.ui.MusicPlayerScreen
import expo.modules.musicplayer.ui.MusicPlayerViewModel

class MusicPlayerView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val viewModel = MusicPlayerViewModel()
  private val viewModelStore = ViewModelStore()

  private val composeView = ComposeView(context).apply {
    setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)
    setContent {
      MaterialTheme {
        MusicPlayerScreen(viewModel = viewModel)
      }
    }
  }

  init {
    viewModel.initialize(context)
    addView(composeView)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    findViewTreeLifecycleOwner()?.let { lifecycleOwner ->
      composeView.setViewTreeLifecycleOwner(lifecycleOwner)
    }
    findViewTreeSavedStateRegistryOwner()?.let { owner ->
      composeView.setViewTreeSavedStateRegistryOwner(owner)
    }
    composeView.setViewTreeViewModelStoreOwner(object : ViewModelStoreOwner {
      override val viewModelStore: ViewModelStore
        get() = this@MusicPlayerView.viewModelStore
    })
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    viewModelStore.clear()
  }

  // ===== JS 调用方法 =====

  fun setAudioUrl(url: String) {
    viewModel.setAudioUrl(url)
  }

  fun setCoverUrl(url: String?) {
    viewModel.setCoverUrl(url ?: "")
  }

  fun setTitle(title: String?) {
    viewModel.setTitle(title ?: "")
  }

  fun setArtist(artist: String?) {
    viewModel.setArtist(artist ?: "")
  }

  fun setPlaying(playing: Boolean) {
    viewModel.setPlaying(playing)
  }

  fun seekTo(positionMs: Long) {
    viewModel.seekTo(positionMs)
  }

  fun setDuration(durationMs: Long) {
    viewModel.setDuration(durationMs)
  }

  fun setRate(rate: Float) {
    viewModel.setRate(rate)
  }

  fun setVolume(volume: Float) {
    viewModel.setVolume(volume)
  }

  fun setPlaylist(playlist: List<Map<String, Any>>?) {
    viewModel.setPlaylist(playlist)
  }

  fun setCurrentIndex(index: Int) {
    viewModel.setCurrentIndex(index)
  }

  fun setComments(comments: List<Map<String, Any>>?) {
    viewModel.setComments(comments)
  }

  fun setRating(rating: Map<String, Any>?) {
    viewModel.setRating(rating)
  }

  fun setShowComments(show: Boolean) {
    viewModel.setShowComments(show)
  }

  fun play() {
    viewModel.play()
  }

  fun pause() {
    viewModel.pause()
  }

  fun togglePlay() {
    viewModel.togglePlay()
  }

  fun getCurrentPosition(): Long {
    return viewModel.getCurrentPosition()
  }

  fun getDuration(): Long {
    return viewModel.getDuration()
  }

  fun next() {
    viewModel.next()
  }

  fun previous() {
    viewModel.previous()
  }

  fun loadComments(page: Int) {
    viewModel.loadComments(page)
  }

  fun release() {
    viewModel.release()
  }
}
