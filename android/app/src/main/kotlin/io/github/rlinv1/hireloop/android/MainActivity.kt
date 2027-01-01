package io.github.rlinv1.hireloop.android

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import io.github.rlinv1.hireloop.android.ui.HireLoopApp
import io.github.rlinv1.hireloop.android.ui.HireLoopTheme
import io.github.rlinv1.hireloop.android.ui.WindowColors

class MainActivity : ComponentActivity() {
    private val model: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) model.finishWebsiteSignIn(intent?.dataString)
        setContent {
            HireLoopTheme {
                WindowColors(window)
                HireLoopApp(model)
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        model.finishWebsiteSignIn(intent.dataString)
    }
}
