package io.github.rlinv1.hireloop.android.ui

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.github.rlinv1.hireloop.android.AppViewModel

@Composable
fun SignInScreen(model: AppViewModel) {
    val state by model.signIn.collectAsStateWithLifecycle()
    var address by rememberSaveable { mutableStateOf(model.savedAddress) }
    var email by rememberSaveable { mutableStateOf("") }
    val page by model.browserPage.collectAsStateWithLifecycle()
    val context = LocalContext.current
    LaunchedEffect(page) {
        val url = page ?: return@LaunchedEffect
        val found = try {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
        model.browserOpened(found)
    }
    // Not rememberSaveable: the password never goes into the saved state Android keeps for the activity.
    var password by remember { mutableStateOf("") }

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .imePadding()
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Spacer(Modifier.height(32.dp))
        Text("HireLoop", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        Text(
            "Swipe right to add a job to your auto-apply queue, left to skip it. " +
                "Once you turn on Auto Apply, the HireLoop extension on your computer fills and submits the queued applications.",
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = address,
            onValueChange = { address = it },
            label = { Text("HireLoop API address") },
            placeholder = { Text("http://192.168.1.20:8000") },
            supportingText = { Text("The API's address, as in the extension, not the web app's.") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Next),
            modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
            modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("Password") },
            singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
            modifier = Modifier.fillMaxWidth(),
        )
        state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        Button(
            onClick = { model.signIn(address, email, password) },
            enabled = !state.busy && address.isNotBlank() && email.isNotBlank() && password.isNotEmpty(),
            modifier = Modifier.fillMaxWidth().height(48.dp),
            colors = brandButtonColors(),
        ) {
            if (state.busy) {
                CircularProgressIndicator(Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp)
            } else {
                Text("Sign in")
            }
        }
        OutlinedButton(
            onClick = { model.signInOnWebsite(address) },
            enabled = !state.busy && address.isNotBlank(),
            modifier = Modifier.fillMaxWidth().height(48.dp),
        ) { Text("Sign In on the Website") }
        Text(
            "Use Google, LinkedIn, GitHub or your email there, then press Connect.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

/**
 * Signed in, but the server didn't answer at launch (the phone is offline,
 * or the server is off). The session is kept, so Try again needs no
 * password; Sign out ends it.
 */
@Composable
fun OfflineScreen(model: AppViewModel, why: String) {
    val signingOut by model.signingOut.collectAsStateWithLifecycle()
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically),
    ) {
        Text("Can't reach HireLoop", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text(why)
        Text(
            "You're still signed in to ${model.savedAddress}. Check that your server is running and your phone can reach it, then try again.",
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Button(
            onClick = { model.retry() },
            enabled = !signingOut,
            modifier = Modifier.fillMaxWidth().height(48.dp),
            colors = brandButtonColors(),
        ) { Text("Try again") }
        OutlinedButton(
            onClick = { model.signOut() },
            enabled = !signingOut,
            modifier = Modifier.fillMaxWidth(),
        ) { Text(if (signingOut) "Signing out…" else "Sign out") }
    }
}
