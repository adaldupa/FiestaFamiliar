"""Acceso privado al conductor. No publica archivos ni abre rutas HTTP."""
from urllib.parse import quote

from vendor.qrcodegen import QrCode


def control_url(address, port, ticket):
    # Algunos lectores móviles abren la URL sin el fragmento que sigue a #.
    return f'http://{address}:{port}/conectar/' + quote(ticket, safe='')


def qr_ppm(url):
    """Imagen en memoria con cuatro módulos blancos de margen por lado."""
    qr = QrCode.encode_text(url, QrCode.Ecc.MEDIUM)
    size = qr.get_size()
    side = size + 8
    pixels = bytearray(f'P6\n{side} {side}\n255\n', 'ascii')
    for y in range(-4, size + 4):
        for x in range(-4, size + 4):
            pixels.extend(b'\x00' * 3 if qr.get_module(x, y) else b'\xff' * 3)
    return bytes(pixels)


def show_qr(addresses, port, ticket):
    # Tk se importa solo aquí. El servidor y la conexión manual no lo requieren.
    import tkinter as tk
    from tkinter import ttk

    win = tk.Tk()
    try:
        win.withdraw()
        win.title('La Gran Noche de Retos · Conductor')
        win.resizable(False, False)
        bg = '#07372f'
        win.configure(bg=bg)
        def label(text, size=11, color='#fff5df', bold=False):
            tk.Label(win, text=text, bg=bg, fg=color, justify='center',
                     font=('Segoe UI', size, 'bold' if bold else 'normal')).pack(padx=22, pady=3)

        label('ACCESO PRIVADO', 10, '#efc77b', True)
        label('Conecta el celular del conductor', 15, bold=True)
        label('Usa la misma Wi-Fi y escanea con la cámara.\nAbre el enlace completo en el navegador del celular.')
        picture = tk.Label(win, bg='white', borderwidth=0, highlightthickness=0)
        picture.pack(pady=10)
        address = tk.StringVar(win, value=addresses[0])

        def refresh(event=None):
            data = qr_ppm(control_url(address.get(), port, ticket))
            image = tk.PhotoImage(master=win, data=data, format='PPM')
            scale = max(1, min(8, win.winfo_screenheight() // (2 * image.width())))
            picture.image = image.zoom(scale, scale)
            picture.configure(image=picture.image)

        if len(addresses) > 1:
            label('Elige la dirección de la Wi-Fi compartida', 10)
            networks = ttk.Combobox(win, values=addresses, textvariable=address, state='readonly')
            networks.pack()
            networks.bind('<<ComboboxSelected>>', refresh)
        else:
            label('Red local · ' + addresses[0], 10)
        label('No proyectes ni compartas este código.', 10, '#efc77b', True)
        ttk.Button(win, text='Cerrar QR y seguir jugando', command=win.quit).pack(pady=(6, 16))
        win.protocol('WM_DELETE_WINDOW', win.quit)
        win.bind('<Escape>', lambda event: win.quit())
        refresh()
        win.update_idletasks()
        # En modo Extender, Windows debe tener la computadora como pantalla principal.
        x = max(0, (win.winfo_screenwidth() - win.winfo_reqwidth()) // 2)
        y = max(0, (win.winfo_screenheight() - win.winfo_reqheight()) // 2)
        win.geometry(f'+{x}+{y}')
        win.deiconify()
        win.lift()
        win.mainloop()
    finally:
        win.destroy()
