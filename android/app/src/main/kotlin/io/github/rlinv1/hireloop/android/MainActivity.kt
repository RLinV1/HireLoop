package io.github.rlinv1.hireloop.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import io.github.rlinv1.hireloop.android.ui.HireLoopApp
import io.github.rlinv1.hireloop.android.ui.HireLoopTheme

class MainActivity : ComponentActivity() {
    private val model: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            HireLoopTheme {
                HireLoopApp(model)
            }
        }
    }
}
