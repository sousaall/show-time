#!/usr/bin/env python3
"""
Show Time App Backend API Testing
Tests all backend endpoints for the musical menu application
"""

import requests
import sys
import json
from datetime import datetime
from typing import Dict, Any, Optional

class ShowTimeAPITester:
    def __init__(self, base_url="https://live-music-menu.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        self.presentation_id = None
        self.song_id = None
        self.request_id = None
        self.client_id = f"test_client_{datetime.now().strftime('%H%M%S')}"

    def log_test(self, name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details,
            "response_data": response_data
        })

    def make_request(self, method: str, endpoint: str, data: Dict = None, expected_status: int = 200) -> tuple[bool, Dict]:
        """Make HTTP request and return success status and response data"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
            else:
                return False, {"error": f"Unsupported method: {method}"}

            success = response.status_code == expected_status
            try:
                response_data = response.json()
            except:
                response_data = {"status_code": response.status_code, "text": response.text}

            return success, response_data

        except requests.exceptions.RequestException as e:
            return False, {"error": str(e)}

    def test_1_login_musician(self):
        """Test 1: Login do músico com admin/showtime2024"""
        success, response = self.make_request(
            'POST', 
            'auth/login',
            {"username": "admin", "password": "showtime2024"}
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.log_test("Login do músico", True, "Login successful")
            return True
        else:
            self.log_test("Login do músico", False, f"Login failed: {response}")
            return False

    def test_2_create_song(self):
        """Test 2: Criar música no repertório via API POST /api/songs"""
        song_data = {
            "title": "Evidências",
            "artist": "Chitãozinho & Xororó", 
            "category": "nacional"
        }
        
        success, response = self.make_request(
            'POST',
            'songs',
            song_data,
            expected_status=200
        )
        
        if success and 'id' in response:
            self.song_id = response['id']
            self.log_test("Criar música", True, f"Song created with ID: {self.song_id}")
            return True
        else:
            self.log_test("Criar música", False, f"Failed to create song: {response}")
            return False

    def test_3_list_songs(self):
        """Test 3: Listar músicas via API GET /api/songs"""
        success, response = self.make_request('GET', 'songs')
        
        if success and isinstance(response, list):
            song_count = len(response)
            self.log_test("Listar músicas", True, f"Retrieved {song_count} songs")
            return True
        else:
            self.log_test("Listar músicas", False, f"Failed to list songs: {response}")
            return False

    def test_4_start_presentation(self):
        """Test 4: Iniciar apresentação via API POST /api/presentation/start"""
        # First try to end any existing presentation
        self.make_request('POST', 'presentation/end')
        
        success, response = self.make_request(
            'POST',
            'presentation/start',
            expected_status=200
        )
        
        if success and 'presentation_id' in response:
            self.presentation_id = response['presentation_id']
            self.log_test("Iniciar apresentação", True, f"Presentation started: {self.presentation_id}")
            return True
        else:
            self.log_test("Iniciar apresentação", False, f"Failed to start presentation: {response}")
            return False

    def test_5_get_current_presentation(self):
        """Test 5: Verificar apresentação ativa via API GET /api/presentation/current"""
        success, response = self.make_request('GET', 'presentation/current')
        
        if success and response.get('status') == 'active':
            self.log_test("Verificar apresentação ativa", True, f"Active presentation found: {response.get('id')}")
            return True
        else:
            self.log_test("Verificar apresentação ativa", False, f"No active presentation: {response}")
            return False

    def test_6_create_request(self):
        """Test 6: Criar pedido de música (cliente) via API POST /api/requests"""
        if not self.song_id:
            self.log_test("Criar pedido", False, "No song ID available")
            return False
            
        # Note: This test will fail without proper client session authentication
        # Client requests require session cookies from Google OAuth
        request_data = {
            "song_id": self.song_id,
            "tip_amount": 0,
            "message": None
        }
        
        success, response = self.make_request(
            'POST',
            'requests',
            request_data,
            expected_status=401  # Expected to fail without client auth
        )
        
        if success:  # 401 is expected
            self.log_test("Criar pedido (sem auth)", True, "Correctly rejected request without client auth")
            return True
        else:
            self.log_test("Criar pedido (sem auth)", False, f"Unexpected response: {response}")
            return False

    def test_7_list_requests(self):
        """Test 7: Listar pedidos via API GET /api/requests"""
        success, response = self.make_request('GET', 'requests')
        
        if success and isinstance(response, list):
            request_count = len(response)
            self.log_test("Listar pedidos", True, f"Retrieved {request_count} requests")
            return True
        else:
            self.log_test("Listar pedidos", False, f"Failed to list requests: {response}")
            return False

    def test_8_accept_request(self):
        """Test 8: Aceitar pedido via API POST /api/requests/{id}/accept"""
        if not self.request_id:
            self.log_test("Aceitar pedido", False, "No request ID available")
            return False
            
        success, response = self.make_request(
            'POST',
            f'requests/{self.request_id}/accept',
            expected_status=200
        )
        
        if success:
            self.log_test("Aceitar pedido", True, "Request accepted successfully")
            return True
        else:
            self.log_test("Aceitar pedido", False, f"Failed to accept request: {response}")
            return False

    def test_9_client_cycle(self):
        """Test 9: Testar ciclo do cliente via API GET /api/client/cycle"""
        success, response = self.make_request('GET', 'client/cycle')
        
        if success and 'logged_in' in response:
            logged_in = response.get('logged_in', False)
            cycle_info = f"Logged in: {logged_in}, Requests: {response.get('requests_in_cycle', 0)}"
            self.log_test("Ciclo do cliente", True, cycle_info)
            return True
        else:
            self.log_test("Ciclo do cliente", False, f"Failed to get client cycle: {response}")
            return False

    def test_10_pause_presentation(self):
        """Test 10a: Pausar apresentação"""
        success, response = self.make_request(
            'POST',
            'presentation/pause',
            expected_status=200
        )
        
        if success:
            self.log_test("Pausar apresentação", True, "Presentation paused")
            return True
        else:
            self.log_test("Pausar apresentação", False, f"Failed to pause: {response}")
            return False

    def test_11_resume_presentation(self):
        """Test 10b: Retomar apresentação"""
        success, response = self.make_request(
            'POST',
            'presentation/resume',
            expected_status=200
        )
        
        if success:
            self.log_test("Retomar apresentação", True, "Presentation resumed")
            return True
        else:
            self.log_test("Retomar apresentação", False, f"Failed to resume: {response}")
            return False

    def test_12_end_presentation(self):
        """Test 10c: Finalizar apresentação"""
        success, response = self.make_request(
            'POST',
            'presentation/end',
            expected_status=200
        )
        
        if success:
            self.log_test("Finalizar apresentação", True, "Presentation ended")
            return True
        else:
            self.log_test("Finalizar apresentação", False, f"Failed to end: {response}")
            return False

    def test_13_auth_me(self):
        """Test 13: Check authentication endpoint /api/auth/me"""
        success, response = self.make_request('GET', 'auth/me')
        
        if success and response.get('role') == 'admin':
            self.log_test("Auth me (musician)", True, f"Authenticated as: {response.get('username')}")
            return True
        else:
            self.log_test("Auth me (musician)", False, f"Auth check failed: {response}")
            return False

    def test_14_client_session_endpoint(self):
        """Test 14: Test client session endpoint (will fail without valid session_id)"""
        # This endpoint requires a valid Google OAuth session_id
        session_data = {"session_id": "test_invalid_session"}
        
        success, response = self.make_request(
            'POST',
            'auth/client/session',
            session_data,
            expected_status=401  # Expected to fail with invalid session
        )
        
        if success:  # 401 is expected
            self.log_test("Client session (invalid)", True, "Correctly rejected invalid session")
            return True
        else:
            self.log_test("Client session (invalid)", False, f"Unexpected response: {response}")
            return False

    def test_15_pix_simulation(self):
        """Test PIX payment simulation"""
        # Create a request with tip first
        if not self.song_id:
            self.log_test("PIX Simulation", False, "No song ID for PIX test")
            return False
            
        # Start a new presentation for PIX test
        self.make_request('POST', 'presentation/start')
        
        request_data = {
            "song_id": self.song_id,
            "tip_amount": 15.0,
            "message": "Test PIX payment"
        }
        
        success, response = self.make_request('POST', 'requests', request_data)
        
        if success and 'payment_id' in response:
            payment_id = response['payment_id']
            
            # Test payment simulation
            sim_success, sim_response = self.make_request(
                'POST',
                f'payment/{payment_id}/simulate-approval'
            )
            
            if sim_success:
                self.log_test("PIX Simulation", True, f"Payment {payment_id} simulated successfully")
                return True
            else:
                self.log_test("PIX Simulation", False, f"Failed to simulate payment: {sim_response}")
                return False
        else:
            self.log_test("PIX Simulation", False, f"Failed to create PIX request: {response}")
            return False

    def run_all_tests(self):
        """Run all backend tests"""
        print("🎵 Starting Show Time Backend API Tests")
        print("=" * 50)
        
        # Authentication test
        if not self.test_1_login_musician():
            print("❌ Authentication failed - stopping tests")
            return False
            
        # Core functionality tests
        self.test_2_create_song()
        self.test_3_list_songs()
        self.test_4_start_presentation()
        self.test_5_get_current_presentation()
        self.test_6_create_request()
        self.test_7_list_requests()
        self.test_8_accept_request()
        self.test_9_client_cycle()
        
        # Presentation control tests
        self.test_10_pause_presentation()
        self.test_11_resume_presentation()
        self.test_12_end_presentation()
        
        # PIX payment test
        self.test_15_pix_simulation()
        
        # Additional auth tests
        self.test_13_auth_me()
        self.test_14_client_session_endpoint()
        
        # Print summary
        print("\n" + "=" * 50)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return True
        else:
            print(f"⚠️  {self.tests_run - self.tests_passed} tests failed")
            return False

    def get_test_report(self):
        """Get detailed test report"""
        return {
            "total_tests": self.tests_run,
            "passed_tests": self.tests_passed,
            "failed_tests": self.tests_run - self.tests_passed,
            "success_rate": (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0,
            "test_details": self.test_results
        }

def main():
    """Main test execution"""
    tester = ShowTimeAPITester()
    
    try:
        success = tester.run_all_tests()
        
        # Save test report
        report = tester.get_test_report()
        with open('/app/backend_test_report.json', 'w') as f:
            json.dump(report, f, indent=2, default=str)
        
        return 0 if success else 1
        
    except Exception as e:
        print(f"💥 Test execution failed: {e}")
        return 1

if __name__ == "__main__":
    sys.exit(main())