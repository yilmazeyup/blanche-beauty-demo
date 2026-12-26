package nl.myblanche.picture

import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Keeps a picture the client took in "Live op je hand" among the phone's photos (Pictures/Blanche). An iPhone's share
 * sheet has "Save Image" for that; Android's has nothing like it. From Android 10 on an app may add a picture of its own
 * without any permission, so Blanche asks for none; an older phone gets the share sheet (src/picture.ts).
 */
class SavePictureModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SavePicture")

    AsyncFunction("save") { file: String, name: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) throw SaveException("Android 10 or later")
      val resolver = (appContext.reactContext ?: throw Exceptions.ReactContextLost()).contentResolver
      val details = ContentValues().apply {
        put(MediaStore.Images.Media.DISPLAY_NAME, name)
        put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
        put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Blanche")
        // Nobody sees it before it is complete.
        put(MediaStore.Images.Media.IS_PENDING, 1)
      }
      val photo = resolver.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), details)
        ?: throw SaveException("no place for the picture")
      try {
        val from = resolver.openInputStream(Uri.parse(file)) ?: throw SaveException("the picture is gone")
        from.use { input ->
          val to = resolver.openOutputStream(photo) ?: throw SaveException("the photo cannot be written")
          to.use { output -> input.copyTo(output) }
        }
        resolver.update(photo, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null)
      } catch (error: Throwable) {
        resolver.delete(photo, null, null)
        throw error
      }
      return@AsyncFunction true
    }
  }
}

private class SaveException(why: String) : CodedException("The picture was not saved: $why")
