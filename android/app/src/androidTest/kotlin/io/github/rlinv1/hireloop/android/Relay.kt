package io.github.rlinv1.hireloop.android

import java.io.Closeable
import java.io.IOException
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URL
import java.util.Collections
import kotlin.concurrent.thread

/**
 * A port on the emulator that passes every connection on to the test
 * server, until [stop]: then the server has gone away, as a laptop that
 * went to sleep or a phone that lost its network. [start] again brings it
 * back on the same port. The app signs in to [address] instead of the
 * server's own.
 */
class Relay(private val host: String, private val hostPort: Int) : Closeable {
    private var listener: ServerSocket? = null
    private val open: MutableSet<Socket> = Collections.synchronizedSet(mutableSetOf())
    private var port = 0

    val address: String get() = "http://127.0.0.1:$port"

    fun start(): Relay {
        val socket = ServerSocket()
        socket.reuseAddress = true
        socket.bind(InetSocketAddress(InetAddress.getByName("127.0.0.1"), port))
        port = socket.localPort
        listener = socket
        thread(isDaemon = true, name = "relay-accept") {
            while (!socket.isClosed) {
                val inbound = try {
                    socket.accept()
                } catch (_: IOException) {
                    break
                }
                thread(isDaemon = true, name = "relay-pipe") { pipe(inbound) }
            }
        }
        return this
    }

    private fun pipe(inbound: Socket) {
        open += inbound
        val outbound = try {
            Socket(host, hostPort)
        } catch (_: IOException) {
            shut(inbound)
            return
        }
        open += outbound
        thread(isDaemon = true, name = "relay-up") { copy(inbound, outbound) }
        copy(outbound, inbound)
    }

    private fun copy(from: Socket, to: Socket) {
        try {
            from.getInputStream().copyTo(to.getOutputStream())
        } catch (_: IOException) {
            // Either end closed: the other goes too.
        } finally {
            shut(from)
            shut(to)
        }
    }

    private fun shut(socket: Socket) {
        open -= socket
        try {
            socket.close()
        } catch (_: IOException) {
        }
    }

    /** The server is gone: nothing listens on the port, and the connections the app keeps open are cut. */
    fun stop() {
        listener?.close()
        listener = null
        synchronized(open) { open.toList() }.forEach { shut(it) }
    }

    override fun close() = stop()

    companion object {
        /** A relay to the stack the emulator tests run against. */
        fun toServer(): Relay {
            val url = URL(E2e.apiUrl)
            return Relay(url.host, if (url.port > 0) url.port else url.defaultPort).start()
        }
    }
}
