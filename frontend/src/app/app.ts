import { Component, HostListener } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  @HostListener('window:pageshow', ['$event'])
  protected handlePageRestore(event: PageTransitionEvent) {
    if (event.persisted && window.location.pathname.startsWith('/admin')) {
      window.location.reload();
    }
  }
}
